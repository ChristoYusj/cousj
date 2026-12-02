// Two reads of B26 (02 §7.1; 05 M35, M44): get_person_card(p_user_id), another member's card, and
// list_faculties(), M44's faculty picker. The card is read by the member's id only, as 05 M35's as-built line
// says: the server checks private.in_ride_context(caller, p_user_id), which takes no context. Outside it the
// answer is not_found, the same for a hidden member, a blocked one and an unknown id, so the caller cannot tell
// them apart (08 §6.4). Each answer is parsed with @cousj/schemas and settled as the first run's reads settle
// theirs (first-run-reads.ts): the parsed answer, the server's parsed error or a fault on the way, never both;
// a malformed answer is `unknown` and keeps nothing the server sent. The caller owns the time limit and passes
// its abort signal. update_my_preferences gets its wrapper with the screen that writes it (08 §9.1).
import { parseFaculties, parsePersonCard, type Faculty, type PersonCard } from '@cousj/schemas';
import { settle, type Pending, type RpcResult } from './first-run-reads.ts';

export type { Faculty, FacultyKind, PersonCard } from '@cousj/schemas';

/** The part of a client getPersonCard uses; a SupabaseClient typed with the generated Database has it. */
export interface PersonCardClient {
  rpc(
    name: 'get_person_card',
    args: { p_user_id: string },
  ): {
    abortSignal(signal: AbortSignal): Pending;
  };
}

/** The part of a client listFaculties uses; a SupabaseClient typed with the generated Database has it. */
export interface FacultyListClient {
  rpc(name: 'list_faculties'): { abortSignal(signal: AbortSignal): Pending };
}

/** The card of `userId` (05 M35); not_found outside the caller's ride context. */
export async function getPersonCard(
  client: PersonCardClient,
  userId: string,
  signal: AbortSignal,
): Promise<RpcResult<PersonCard>> {
  const answer = await client.rpc('get_person_card', { p_user_id: userId }).abortSignal(signal);
  // A card of another member than the one asked for is a fault, never shown in its place.
  return settle(answer, signal, (data) => {
    const card = parsePersonCard(data);
    return card?.id.toLowerCase() === userId.toLowerCase() ? card : null;
  });
}

/** The active faculties, in the server's order; [] when none is active. */
export async function listFaculties(
  client: FacultyListClient,
  signal: AbortSignal,
): Promise<RpcResult<readonly Faculty[]>> {
  return settle(await client.rpc('list_faculties').abortSignal(signal), signal, parseFaculties);
}
