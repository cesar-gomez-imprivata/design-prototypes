var PATIENTS = [
  {
    mrn: '3872616',
    phone: '+1 213-489-3863',
    firstName: 'Linda',
    lastName: 'Moreno',
    dob: '1974-12-16',
    email: 'lindamoreno@gmail.com',
    photo: '../assets/images/photo-linda-moreno.png',
    enrolledOn: '2025-11-14',
    enrolledBy: 'In-person enrollment',
    enrolledAt: 'Front desk'
  },
  {
    mrn: '1234567',
    phone: '+1 310-555-0148',
    firstName: 'Isabella',
    lastName: 'Johnson',
    dob: '2000-12-12',
    email: 'isabellajohnson@gmail.com',
    photo: '../assets/images/photo-isabella-johnson-enrolled.png',
    enrolledOn: '2026-01-01',
    enrolledBy: 'Remote enrollment',
    enrolledAt: 'ID proofing'
  },
  {
    mrn: '799123',
    phone: '+1 704-555-0192',
    firstName: 'Emma',
    aliases: ['Emma', 'Sophia', 'Emma Sophia'],
    lastName: 'Johnson',
    dob: '2000-03-02',
    email: 'emmajohnson@gmail.com',
    photo: '../workflows/assets/images/emma.png',
    enrolledOn: '2026-02-20',
    enrolledBy: 'Remote enrollment',
    enrolledAt: 'ID proofing'
  }
];

function findPatientByMrn(mrn) {
  for (var i = 0; i < PATIENTS.length; i++) {
    if (PATIENTS[i].mrn === mrn) return PATIENTS[i];
  }
  return null;
}

function computeAge(dobStr) {
  var dob = new Date(dobStr + 'T00:00:00');
  var today = new Date();
  var age = today.getFullYear() - dob.getFullYear();
  var hasHadBirthdayThisYear =
    today.getMonth() > dob.getMonth() ||
    (today.getMonth() === dob.getMonth() && today.getDate() >= dob.getDate());
  if (!hasHadBirthdayThisYear) age--;
  return age;
}
