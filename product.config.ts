/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "SolarSag",
  /** Short, lower case. Used for cookies and file names. */
  slug: "solarsag",
  port: 5250,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 200, systems: 40 } } as Plan,
  plans: [
    { id: "van", name: "Van", monthly: 39, currency: "USD", stripePriceEnv: "STRIPE_PRICE_VAN", limits: { members: 3, storageMb: 1000, systems: 50 } },
    { id: "crew", name: "Crew", monthly: 119, currency: "USD", stripePriceEnv: "STRIPE_PRICE_CREW", limits: { members: 10, storageMb: 5000, systems: 200 } },
    { id: "yard", name: "Yard", monthly: 349, currency: "USD", stripePriceEnv: "STRIPE_PRICE_YARD", limits: { members: 40, storageMb: 20000, systems: 750 } },
  ] as Plan[],
  uploads: {
    maxMb: 15,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "image/webp", "text/csv", "text/plain", "application/zip",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"],
  },
};
