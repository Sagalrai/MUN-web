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
    { src: 'https://scontent.fbir1-1.fna.fbcdn.net/v/t1.15752-9/938705769_1112869091734430_8638390790506451809_n.png?_nc_cat=102&_nc_map=urlgen_bucketless&ccb=1-7&_nc_sid=9f807c&_nc_ohc=9pxWEOPhV64Q7kNvwFwS3e5&_nc_oc=AdrHuZ2om-Y_ORivhVp-e4WbmdxippDTFEgfI4xRP8ejDIhVRLYh6dNDeRvXTp4MBlw&_nc_ad=z-m&_nc_cid=5011&_nc_zt=23&_nc_ht=scontent.fbir1-1.fna&_nc_ss=7a32e&oh=03_Q7cD7AFbyczNlRxPrzU2wXrPW1bzEWXqE3na4u1z2bqIRJlSng&oe=6B3477C5', alt: 'Delegates taking part in a Model United Nations conference' },
    { src: 'blob:https://www.instagram.com/2f843c0f-34a1-450d-a1bf-4d4967dd8685', alt: 'Photo from a past MUN conference' },
    { src: 'blob:https://www.instagram.com/f9e01ebc-d9dc-4733-94af-96a379fbe5c7', alt: 'Photo from a past MUN conference' },
    { src: 'blob:https://www.instagram.com/0c6bdc36-03cf-4d60-9577-55419b38543b', alt: 'Photo from a past MUN conference' },
  ],
}
