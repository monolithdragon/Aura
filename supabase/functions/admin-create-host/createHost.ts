/**
 * Új host létrehozása: az admin-create-host Edge Function logikája.
 *
 * Három lépés, mindig ebben a sorrendben:
 * 1. Az adatbázis ellenőrzi a HÍVÓ nevében, hogy admin-e (2FA-val), és hogy szabad-e az
 *    e-mail-cím és a név (`admin_check_new_host`). Amíg ez nem sikerült, a titkos kulccsal
 *    semmi nem történik.
 * 2. Létrejön a fiók e-mail-címmel és jelszóval (a titkos kulccsal, mert ehhez az kell).
 * 3. Az adatbázis a hívó nevében hosttá teszi a fiókot (`admin_make_host`), így a napló az
 *    admint mutatja módosítóként. Ha ez nem sikerül, a 2. lépésben létrehozott fiókot
 *    töröljük, hogy ne maradjon félkész fiók.
 *
 * A fájl szándékosan nem hív közvetlenül Supabase-t: amit a külvilágból használ, azt
 * paraméterként kapja (`CreateHostDeps`). Így a tesztek „ál” változattal futtathatják.
 */

/** A szerveroldali függvények, amelyeket a hívó (admin) nevében hívunk. */
export type CallerFunction = 'admin_check_new_host' | 'admin_make_host';

/** Egy szerveroldali függvény (RPC) hibájának lényege: a gépi kód (pl. `email_taken`). */
export type RpcError = { message: string };

/** A fiókkezelés (Supabase Auth) hibájának lényege. */
export type AccountError = { code?: string; status?: number; message: string };

/** Amit a függvény a külvilágból használ. A valódi változat az index.ts-ben van. */
export type CreateHostDeps = {
  /** Szerveroldali függvény hívása a hívó nevében (az ő jogaival). Hibánál a hibát adja */
  callAsCaller(fn: CallerFunction, args: Record<string, unknown>): Promise<RpcError | null>;
  /** Új fiók e-mail-címmel és jelszóval, megerősített e-mail-címmel (titkos kulccsal) */
  createAccount(email: string, password: string): Promise<{ id: string } | { error: AccountError }>;
  /** Egy fiók törlése (titkos kulccsal). Hibánál a hibát adja */
  deleteAccount(id: string): Promise<AccountError | null>;
};

/** A válasz hibakódjai (a törzsben: `{ "error": "<kód>" }`) és a HTTP állapotkódjuk. */
const ERROR_STATUS = {
  invalid_request: 400,
  forbidden: 403,
  email_invalid: 400,
  email_taken: 409,
  weak_password: 400,
  display_name_invalid: 400,
  display_name_reserved: 400,
  display_name_taken: 409,
  unknown: 500,
} as const;

export type CreateHostErrorCode = keyof typeof ERROR_STATUS;

/** Az adatbázis hibakódjai, amelyeket változatlanul továbbadunk az appnak. */
const DATABASE_ERRORS: readonly string[] = [
  'forbidden',
  'email_taken',
  'display_name_invalid',
  'display_name_reserved',
  'display_name_taken',
];

/** A Supabase Auth hibakódjai → a mi hibakódjaink. */
const ACCOUNT_ERRORS: Record<string, CreateHostErrorCode> = {
  email_exists: 'email_taken',
  email_address_invalid: 'email_invalid',
  validation_failed: 'email_invalid',
  weak_password: 'weak_password',
};

type NewHost = { email: string; password: string; displayName: string };

/** Hibaválasz a gépi kóddal. A személyes adatot (e-mail, jelszó) soha nem írjuk bele. */
function failure(code: CreateHostErrorCode): Response {
  return Response.json({ error: code }, { status: ERROR_STATUS[code] });
}

function fromRpcError(error: RpcError): CreateHostErrorCode {
  return DATABASE_ERRORS.includes(error.message)
    ? (error.message as CreateHostErrorCode)
    : 'unknown';
}

function fromAccountError(error: AccountError): CreateHostErrorCode {
  return (error.code && ACCOUNT_ERRORS[error.code]) || 'unknown';
}

/**
 * A kérés törzse: `{ email, password, displayName }`, mind szöveg. Az e-mail-cím kisbetűs
 * lesz, a név egységes (NFC, egyetlen szóközök, mint az appban). Ha valami hiányzik: `null`.
 */
async function readNewHost(req: Request): Promise<NewHost | null> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return null;
  }
  if (typeof body !== 'object' || body === null) {
    return null;
  }
  const { email, password, displayName } = body as Record<string, unknown>;
  if (typeof email !== 'string' || typeof password !== 'string') {
    return null;
  }
  if (typeof displayName !== 'string') {
    return null;
  }
  const host = {
    email: email.trim().toLowerCase(),
    password,
    displayName: displayName.normalize('NFC').trim().replace(/\s+/g, ' '),
  };
  return host.email && host.password && host.displayName ? host : null;
}

/** Az Edge Function kéréskezelője. Sikernél 201 és `{ id }`, hibánál `{ error }`. */
export async function createHost(req: Request, deps: CreateHostDeps): Promise<Response> {
  if (req.method !== 'POST') {
    return failure('invalid_request');
  }
  const host = await readNewHost(req);
  if (!host) {
    return failure('invalid_request');
  }

  // 1. Admin hívja-e (2FA-val), szabad-e az e-mail-cím és a név?
  const checkError = await deps.callAsCaller('admin_check_new_host', {
    new_email: host.email,
    new_display_name: host.displayName,
  });
  if (checkError) {
    return failure(fromRpcError(checkError));
  }

  // 2. A fiók létrehozása
  const created = await deps.createAccount(host.email, host.password);
  if ('error' in created) {
    const code = fromAccountError(created.error);
    if (code === 'unknown') {
      console.error('admin-create-host: a fiók nem jött létre', created.error.code);
    }
    return failure(code);
  }

  // 3. Hosttá tétel. Ha nem sikerül, a félkész fiókot töröljük.
  const makeError = await deps.callAsCaller('admin_make_host', {
    host_id: created.id,
    new_display_name: host.displayName,
  });
  if (makeError) {
    const deleteError = await deps.deleteAccount(created.id);
    if (deleteError) {
      console.error('admin-create-host: a félkész fiók nem törlődött', created.id);
    }
    return failure(fromRpcError(makeError));
  }

  return Response.json({ id: created.id }, { status: 201 });
}
