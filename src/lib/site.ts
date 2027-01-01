/**
 * Public business details shown on the website and in the portal.
 * PLACEHOLDERS: replace the phone, WhatsApp and email with your real ones before launch.
 */
export const site = {
  name: 'Plumbline',
  tagline: 'Build from anywhere. See it true.',
  city: 'Uyo, Akwa Ibom State',
  phone: '+234 800 000 0000',
  whatsapp: '2348000000000', // international format, no "+" (used for wa.me links)
  email: 'hello@plumbline.ng',
};

export const services = [
  {
    key: 'single_visit',
    name: 'Single verification visit',
    blurb: 'One independent site visit with a stage checklist, dated photo evidence and a locked report.',
    price: null as number | null, // set a number (in naira) to show "From ₦…"; null shows "Quote after consultation"
  },
  {
    key: 'milestone_plan',
    name: 'Milestone inspection plan',
    blurb: 'Visits at every key stage — setting out, foundation, DPC, lintel, roofing, finishing and handover.',
    price: null as number | null,
  },
  {
    key: 'land_check',
    name: 'Land and title check',
    blurb: 'Site visit plus a title search and written opinion from our partner property lawyer.',
    price: null as number | null,
  },
  {
    key: 'managed',
    name: 'Managed construction',
    blurb: 'A Plumbline project manager coordinates your build, with inspections kept independent.',
    price: null as number | null,
    comingSoon: true,
  },
];
