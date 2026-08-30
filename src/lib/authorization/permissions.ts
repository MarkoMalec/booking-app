export const PERMISSIONS = {
  BUSINESS_VIEW: "business.view",
  BUSINESS_SETTINGS_MANAGE: "business.settings.manage",
  BUSINESS_LEGAL_MANAGE: "business.legal.manage",
  BUSINESS_MEMBERS_MANAGE: "business.members.manage",
  BUSINESS_OWNERSHIP_MANAGE: "business.ownership.manage",
  LOCATIONS_CREATE: "locations.create",
  LOCATION_VIEW: "location.view",
  LOCATION_MANAGE: "location.manage",
  LOCATION_SETTINGS_MANAGE: "location.settings.manage",
  BOOKING_INTERVALS_MANAGE: "booking.intervals.manage",
  WORKERS_VIEW: "workers.view",
  WORKERS_MANAGE: "workers.manage",
  SCHEDULES_VIEW: "schedules.view",
  SCHEDULES_MANAGE: "schedules.manage",
  APPOINTMENTS_VIEW_ALL: "appointments.view.all",
  APPOINTMENTS_MANAGE_ALL: "appointments.manage.all",
  APPOINTMENTS_OVERRIDE_CONFLICTS: "appointments.override.conflicts",
  APPOINTMENTS_VIEW_OWN: "appointments.view.own",
  APPOINTMENTS_MANAGE_OWN: "appointments.manage.own",
  CLIENTS_VIEW: "clients.view",
  CLIENTS_MANAGE: "clients.manage",
  WAITLIST_VIEW: "waitlist.view",
  WAITLIST_MANAGE: "waitlist.manage",
  SERVICES_MANAGE: "services.manage",
  TRANSFERS_CREATE: "transfers.create",
  TRANSFERS_APPROVE: "transfers.approve",
  TRANSFERS_OVERRIDE: "transfers.override",
  PERMISSIONS_MANAGE: "permissions.manage",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export type PermissionDefinition = {
  key: Permission;
  label: string;
  description: string;
  scope: "BUSINESS" | "LOCATION";
  managerDelegable: boolean;
  ownerOnly?: boolean;
};

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  {
    key: PERMISSIONS.BUSINESS_VIEW,
    label: "Pregled poslovanja",
    description: "Može otvoriti poslovni dashboard i osnovne podatke.",
    scope: "BUSINESS",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.BUSINESS_SETTINGS_MANAGE,
    label: "Postavke poslovanja",
    description: "Može uređivati globalne postavke poslovanja.",
    scope: "BUSINESS",
    managerDelegable: false,
    ownerOnly: true,
  },
  {
    key: PERMISSIONS.BUSINESS_LEGAL_MANAGE,
    label: "Pravni podaci",
    description: "Može uređivati pravni naziv, OIB i podatke za naplatu.",
    scope: "BUSINESS",
    managerDelegable: false,
    ownerOnly: true,
  },
  {
    key: PERMISSIONS.BUSINESS_MEMBERS_MANAGE,
    label: "Članovi poslovanja",
    description: "Može pozivati, suspendirati i uređivati članove poslovanja.",
    scope: "BUSINESS",
    managerDelegable: false,
    ownerOnly: true,
  },
  {
    key: PERMISSIONS.BUSINESS_OWNERSHIP_MANAGE,
    label: "Vlasništvo",
    description: "Može dodavati i uklanjati vlasnike poslovanja.",
    scope: "BUSINESS",
    managerDelegable: false,
    ownerOnly: true,
  },
  {
    key: PERMISSIONS.LOCATIONS_CREATE,
    label: "Kreiranje lokacija",
    description: "Može dodavati nove fizičke lokacije.",
    scope: "BUSINESS",
    managerDelegable: false,
    ownerOnly: true,
  },
  {
    key: PERMISSIONS.LOCATION_VIEW,
    label: "Pregled lokacije",
    description: "Može vidjeti osnovne operativne podatke lokacije.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.LOCATION_MANAGE,
    label: "Upravljanje lokacijom",
    description: "Može uređivati ili arhivirati lokaciju.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.LOCATION_SETTINGS_MANAGE,
    label: "Postavke lokacije",
    description:
      "Može uređivati kontakt, radno vrijeme i booking pravila lokacije.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.BOOKING_INTERVALS_MANAGE,
    label: "Razmaci između rezervacija",
    description:
      "Može uređivati razmak lokacije te posebne razmake usluga i djelatnika na lokaciji.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.WORKERS_VIEW,
    label: "Pregled djelatnika",
    description: "Može vidjeti djelatnike i raspoloživost na lokaciji.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.WORKERS_MANAGE,
    label: "Upravljanje djelatnicima",
    description:
      "Može dodavati, uređivati i arhivirati djelatnike na lokaciji.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.SCHEDULES_VIEW,
    label: "Pregled rasporeda",
    description: "Može vidjeti rasporede djelatnika na lokaciji.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.SCHEDULES_MANAGE,
    label: "Upravljanje rasporedima",
    description: "Može uređivati rasporede djelatnika na lokaciji.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.APPOINTMENTS_VIEW_ALL,
    label: "Svi termini lokacije",
    description: "Može vidjeti termine svih djelatnika na lokaciji.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.APPOINTMENTS_MANAGE_ALL,
    label: "Uređivanje svih termina",
    description:
      "Može kreirati, mijenjati i otkazivati termine drugih djelatnika na lokaciji.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.APPOINTMENTS_OVERRIDE_CONFLICTS,
    label: "Namjerno preklapanje termina",
    description:
      "Može namjerno spremiti termine koji se vremenski preklapaju, uz zadržavanje ostalih pravila rasporeda i revizijskog zapisa.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.APPOINTMENTS_VIEW_OWN,
    label: "Vlastiti termini",
    description:
      "Može vidjeti termine koji su dodijeljeni njegovom profilu djelatnika.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.APPOINTMENTS_MANAGE_OWN,
    label: "Uređivanje vlastitih termina",
    description:
      "Može uređivati termine dodijeljene njegovom profilu djelatnika.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.CLIENTS_VIEW,
    label: "Pregled klijenata",
    description: "Može vidjeti klijente povezane s lokacijom.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.CLIENTS_MANAGE,
    label: "Upravljanje klijentima",
    description: "Može uređivati klijente u operativnom radu lokacije.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.WAITLIST_VIEW,
    label: "Pregled liste čekanja",
    description:
      "Može vidjeti tko čeka na oslobođeni termin i u kojem je statusu.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.WAITLIST_MANAGE,
    label: "Upravljanje listom čekanja",
    description:
      "Može dodavati i uklanjati prijave, mijenjati prioritet te ručno ponuditi ili rezervirati oslobođeni termin.",
    scope: "LOCATION",
    managerDelegable: true,
  },
  {
    key: PERMISSIONS.SERVICES_MANAGE,
    label: "Usluge lokacije",
    description: "Može uključivati i podešavati usluge dostupne na lokaciji.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.TRANSFERS_CREATE,
    label: "Zahtjevi za transfer",
    description: "Može slati ili tražiti djelatnike za ovu lokaciju.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.TRANSFERS_APPROVE,
    label: "Odobravanje transfera",
    description: "Može odobriti ili odbiti transfere za ovu lokaciju.",
    scope: "LOCATION",
    managerDelegable: false,
  },
  {
    key: PERMISSIONS.TRANSFERS_OVERRIDE,
    label: "Vlasnički override transfera",
    description: "Može nadjačati standardni transfer workflow uz razlog.",
    scope: "BUSINESS",
    managerDelegable: false,
    ownerOnly: true,
  },
  {
    key: PERMISSIONS.PERMISSIONS_MANAGE,
    label: "Posebne ovlasti",
    description:
      "Može dodjeljivati dopuštene posebne ovlasti korisnicima niže razine.",
    scope: "LOCATION",
    managerDelegable: false,
  },
];

export const MANAGER_DELEGABLE_PERMISSIONS = new Set<Permission>(
  PERMISSION_CATALOG.filter((permission) => permission.managerDelegable).map(
    (permission) => permission.key,
  ),
);

export function isPermission(value: string): value is Permission {
  return PERMISSION_CATALOG.some((permission) => permission.key === value);
}
