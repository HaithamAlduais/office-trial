// The test sign-in for the Brain's pictures (brain-ui/brain.mjs shots): signs a browser in as the first made-up person
// of a role, through the product's own route. «public» stays signed out.
import { PEOPLE } from "../../people.ts";

type Request = { post: (url: string, options: { data: unknown }) => Promise<{ ok: () => boolean; status: () => number }> };

export default async function signIn(request: Request, base: string, role: string): Promise<void> {
  if (role === "public") return;
  const person = PEOPLE.find((p) => p.role === role);
  if (!person) throw new Error(`no made-up person has the role ${role}`);
  const answer = await request.post(`${base}/api/sign-in`, { data: { person: person.id } });
  if (!answer.ok()) throw new Error(`the sign-in as ${role} answered ${answer.status()}`);
}
