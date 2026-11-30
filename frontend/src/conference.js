// Keep conference content and replaceable public assets in one place.
export const conference = {
  name: 'MUN 2026',
  tagline: 'A student conference in Dharan.',
  date: '25 to 27 December 2026',
  venue: 'Dharan Depot Secondary School',
  fee: 'Rs. 2,999',
  eligibility: 'Classes 7 to 12',
  // Replace these null values with local asset imports or public paths when ready.
  heroImage: null,
  aboutImage: null,
  // Local eSewa QR image displayed during payment.
  qrImage: '/esewa-payment-qr.png',
  committees: [
    { name: 'DISEC', focus: 'Debate disarmament and international security.' },
    { name: 'UNHRC', focus: 'Discuss human rights and how to protect them.' },
    { name: 'IP', focus: 'Report on the debates and key moments of MUN.' },
    { name: 'UNSC', focus: 'Respond to conflicts and questions of global peace.' },
    { name: 'FPN', focus: 'Federal Parliament of Nepal: debate national issues and laws.' },
  ],
  pastPhotos: [
    { src: '/past-conferences/past-mun-speech.png', alt: 'Two students speaking at the MUN podium' },
    { src: '/past-conferences/past-mun-audience.png', alt: 'Students attending a Model United Nations session' },
    { src: '/past-conferences/past-mun-debate.png', alt: 'Delegates researching and debating in committee' },
  ],
}
