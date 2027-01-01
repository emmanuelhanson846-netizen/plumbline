/** Who can sign up on the website, and what each sign-up asks for. */

export type SignupRole = 'client' | 'inspector' | 'engineer' | 'lawyer' | 'architect';
export type ProfessionalRole = Exclude<SignupRole, 'client'>;

export interface SignupRoleInfo {
  key: SignupRole;
  name: string;
  /** "Sign up as an inspector" */
  article: 'a' | 'an';
  pickerLine: string;
  access: string;
  subtitle: string;
  professional: boolean;
  /** Registration bodies the applicant can choose from. One entry means it is fixed. */
  bodies?: string[];
  numberLabel?: string;
  companyLabel?: string;
  checks?: string[];
}

export const SIGNUP_ROLES: Record<SignupRole, SignupRoleInfo> = {
  client: {
    key: 'client',
    name: 'Client',
    article: 'a',
    pickerLine: 'You own the property. Book inspections, follow your build and decide on payment requests.',
    access: 'Ready straight away',
    subtitle: 'Your free owner account. It takes under a minute and needs no payment.',
    professional: false,
  },
  inspector: {
    key: 'inspector',
    name: 'Inspector',
    article: 'an',
    pickerLine: 'You’re a registered builder or engineer and want to inspect sites in and around Uyo.',
    access: 'Checked before first visit',
    subtitle: 'Apply to inspect for Plumbline. We check every inspector before they visit a site.',
    professional: true,
    bodies: ['COREN', 'CORBON'],
    numberLabel: 'Registration number',
    companyLabel: 'Company (optional)',
    checks: ['Identity', 'COREN or CORBON registration', 'Two professional references', 'A supervised trial inspection'],
  },
  engineer: {
    key: 'engineer',
    name: 'Engineer',
    article: 'an',
    pickerLine: 'You’re a registered engineer and want to review designs and site work for owners.',
    access: 'Checked before first job',
    subtitle: 'Apply to give engineering reviews and site checks for Plumbline clients.',
    professional: true,
    bodies: ['COREN'],
    numberLabel: 'COREN registration number',
    companyLabel: 'Company (optional)',
    checks: ['Identity', 'COREN registration', 'Two professional references'],
  },
  lawyer: {
    key: 'lawyer',
    name: 'Lawyer',
    article: 'a',
    pickerLine: 'You’re a property lawyer and want to run title searches and write opinions for land checks.',
    access: 'Checked before first case',
    subtitle: 'Apply to handle land and title checks for Plumbline clients.',
    professional: true,
    bodies: ['NBA'],
    numberLabel: 'Supreme Court enrolment number',
    companyLabel: 'Law firm (optional)',
    checks: ['Identity', 'Enrolment and NBA membership', 'Two professional references'],
  },
  architect: {
    key: 'architect',
    name: 'Architect',
    article: 'an',
    pickerLine: 'You’re a registered architect and want to review drawings and approvals for owners.',
    access: 'Checked before first job',
    subtitle: 'Apply to review drawings and approvals for Plumbline clients.',
    professional: true,
    bodies: ['ARCON'],
    numberLabel: 'ARCON registration number',
    companyLabel: 'Practice (optional)',
    checks: ['Identity', 'ARCON registration', 'Two professional references'],
  },
};

export const SIGNUP_ORDER: SignupRole[] = ['client', 'inspector', 'engineer', 'lawyer', 'architect'];

export const isSignupRole = (v: unknown): v is SignupRole =>
  typeof v === 'string' && (SIGNUP_ORDER as string[]).includes(v);
