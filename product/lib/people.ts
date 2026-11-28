// The three made-up people of the made-up sign-in. None of them is a real person.

export type Role = "user" | "member" | "admin";
export const ROLES: readonly Role[] = ["user", "member", "admin"];

export type Person = {
  id: string;
  role: Role;
  name: { en: string; ar: string };
};

export const PEOPLE: readonly Person[] = [
  { id: "maya", role: "user", name: { en: "Maya", ar: "مايا" } },
  { id: "karim", role: "member", name: { en: "Karim", ar: "كريم" } },
  { id: "lena", role: "admin", name: { en: "Lena", ar: "لينا" } },
];

export function personById(id: unknown): Person | null {
  return PEOPLE.find((p) => p.id === id) ?? null;
}
