const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@0.22.2/weights';
// Used for enroll capture and bulk-photo enrollment: subject is close to the
// camera and well framed, so a smaller/faster input size is fine.
const DETECT_OPTS = () => new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
// Used for the live check-in scanner: faces are farther away and smaller in
// the frame, so we use a larger detector input (more pixels analyzed = better
// chance of finding small/distant faces) and a slightly lower score threshold
// (more lenient about weak detections). This costs more CPU per scan — the
// input size scales with the check-in resolution mode so a phone/laptop on
// "native" or 720p isn't forced to pay 4K-detector costs, while an actual 4K
// webcam gets the larger input size it needs to resolve small/distant faces
// in that much bigger frame.
const CHECKIN_DETECT_OPTS = () => {
  const mode = checkinResMode();
  const inputSize = mode === '4k' ? 608 : mode === '1080p' ? 512 : 416;
  return new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.42 });
};
const MATCH_THRESHOLD = 0.5;

// ---------- Supabase config ----------
// Supabase is required for all church data. Members, enrolled faces,
// attendance, and follow-up records are stored in the Supabase kv table.

let supa = null;
if (SUPABASE_URL && SUPABASE_ANON_KEY && window.supabase) {
  try { supa = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); }
  catch (e) { console.error('Supabase init failed:', e); supa = null; }
}

// ---------- Church roster (master list) + starting follow-up history ----------
const ROSTER_SEED = [{"id": "ailyn-dolotallas", "name": "Ailyn Dolotallas", "group": "Ladies", "ageGroup": "Ladies", "role": "Leader", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "emy-cruz", "name": "Emy Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "fe-morales", "name": "Fe Morales", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jasmine-cano", "name": "Jasmine Cano", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Panapaan 1", "contact": "", "address": "Panapaan 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jerlyn-quezada", "name": "Jerlyn Quezada", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nerrisa-cruz", "name": "Nerrisa Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Villamor Pasay", "contact": "", "address": "Villamor Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "teck-cruz", "name": "Teck Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Villamor Pasay", "contact": "", "address": "Villamor Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "virgie-jimenez", "name": "Virgie Jimenez", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "darius-cruz", "name": "Darius Cruz", "group": "Men", "ageGroup": "Men", "role": "Elder", "area": "Villamor Pasay", "contact": "", "address": "Villamor Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gerry-concepcion", "name": "Gerry Concepcion", "group": "Men", "ageGroup": "Men", "role": "Elder", "area": "Binakayan", "contact": "", "address": "Binakayan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "grenan-ilagan", "name": "Grenan Ilagan", "group": "Men", "ageGroup": "Men", "role": "Pastor", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lawrence-badi", "name": "Lawrence Badi", "group": "Men", "ageGroup": "Men", "role": "Elder", "area": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "contact": "", "address": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rosendo-jimenez", "name": "Rosendo Jimenez", "group": "Men", "ageGroup": "Men", "role": "Elder", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "angelica-temporal", "name": "Angelica Temporal", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "bryan-tangonan", "name": "Bryan Tangonan", "group": "Yamo", "ageGroup": "Yamo", "role": "Pastor", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "dan-leuterio", "name": "Dan Leuterio", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Dasmarinas", "contact": "", "address": "Dasmarinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gen-juntilla", "name": "Gen Juntilla", "group": "Yamo", "ageGroup": "Yamo", "role": "Pastor's Wife", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ichan-juntilla", "name": "Ichan Juntilla", "group": "Yamo", "ageGroup": "Yamo", "role": "Pastor", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jed-castro", "name": "Jed Castro", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Villamor Pasay", "contact": "", "address": "Villamor Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jezel-villalobos", "name": "Jezel Villalobos", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joshua-lavapie", "name": "Joshua Lavapie", "group": "Yamo", "ageGroup": "Yamo", "role": "Pastor", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jun-rupa", "name": "Jun Rupa", "group": "Men", "ageGroup": "Men", "role": "Pastor", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lalaine-ann-bolocon", "name": "Lalaine Ann Bolocon", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "BF Paranaque", "contact": "", "address": "BF Paranaque", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ronnie-daguio", "name": "Ronnie Daguio", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rosevie-flores", "name": "Rosevie Flores", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sam-rupa", "name": "Sam Rupa", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sheena-lavapie", "name": "Sheena Lavapie", "group": "Yamo", "ageGroup": "Yamo", "role": "Pastor's Wife", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "tin-lavapie", "name": "Tin Lavapie", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Buhay na Tubig Imus", "contact": "", "address": "Buhay na Tubig Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "aiesha-sales", "name": "Aiesha Sales", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "contact": "", "address": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "allen-panganiban", "name": "Allen Panganiban", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "andee-peralta", "name": "Andee Peralta", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "april-jimenez", "name": "April Jimenez", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "auriyah-sales", "name": "Auriyah Sales", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "contact": "", "address": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "basti-jacinto", "name": "Basti Jacinto", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "Pasay", "contact": "", "address": "Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "benjie-ogano", "name": "Benjie Ogano", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ian-casa", "name": "Ian Casa", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jeanelle-panganiban", "name": "Jeanelle Panganiban", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kiko-peralta", "name": "Kiko Peralta", "group": "Youth", "ageGroup": "Youth", "role": "Pastor", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lorelei-flores", "name": "Lorelei Flores", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "paolo-coyoca", "name": "Paolo Coyoca", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shayne-badi", "name": "Shayne Badi", "group": "Youth", "ageGroup": "Youth", "role": "Leader", "area": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "contact": "", "address": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "adam-dolotallas", "name": "Adam Dolotallas", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "adriana", "name": "Adriana", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "alisha", "name": "Alisha", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "andrei-lataoan", "name": "Andrei Lataoan", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "San Nicolas 3, Bacoor, Cavite", "contact": "", "address": "San Nicolas 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ashanty-salac", "name": "Ashanty Salac", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "caleb-balmeo", "name": "Caleb Balmeo", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "cici", "name": "Cici", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "cymon", "name": "Cymon", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "daniel-kieran-morales", "name": "Daniel Kieran Morales", "group": "", "ageGroup": "Kids", "role": "", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "emzel", "name": "Emzel", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ezekiel", "name": "Ezekiel", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "faith", "name": "Faith", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "isaiah-reign-ilagan", "name": "Isaiah Reign Ilagan", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ivana", "name": "Ivana", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jana", "name": "Jana", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jasper-sabsalon", "name": "Jasper Sabsalon", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jazel-anne-ricaforte", "name": "Jazel Anne Ricaforte", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jaznie-ricaforte", "name": "Jaznie Ricaforte", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jerome-sabsalon", "name": "Jerome Sabsalon", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jhay-r-casilao", "name": "Jhay-r Casilao", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joaquin-canaynay", "name": "Joaquin Canaynay", "group": "", "ageGroup": "Kids", "role": "", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "john-zyler-rodriguez", "name": "John Zyler Rodriguez", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kelie-ainjel-cabiles", "name": "Kelie Ainjel Cabiles", "group": "", "ageGroup": "Kids", "role": "", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kylie-velasquez", "name": "Kylie Velasquez", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lacey-de-castro", "name": "Lacey De Castro", "group": "", "ageGroup": "Kids", "role": "", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lucas-de-castro", "name": "Lucas De Castro", "group": "", "ageGroup": "Kids", "role": "", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "luis-velasquez", "name": "Luis Velasquez", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lukas-ainjel-cabiles", "name": "Lukas Ainjel Cabiles", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lukkas-lavapie", "name": "Lukkas Lavapie", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Buhay na Tubig, Imus", "contact": "", "address": "Buhay na Tubig, Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mhicaella-velasquez", "name": "Mhicaella Velasquez", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mikee-velasquez", "name": "Mikee Velasquez", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mizzy-klare-grama", "name": "Mizzy Klare Grama", "group": "", "ageGroup": "Kids", "role": "", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "noah-yubili", "name": "Noah Yubili", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "princess-baisas", "name": "Princess Baisas", "group": "", "ageGroup": "Kids", "role": "", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "raynelyn-ugalde", "name": "Raynelyn Ugalde", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sam-lavapie", "name": "Sam Lavapie", "group": "", "ageGroup": "Kids", "role": "", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sean-delos-santos", "name": "Sean Delos Santos", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "serena", "name": "Serena", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "steve-delos-santos", "name": "Steve Delos Santos", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "summer-riley-abellana", "name": "Summer Riley Abellana", "group": "", "ageGroup": "Kids", "role": "", "area": "Villamor Pasay", "contact": "", "address": "Villamor Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "taki-velasquez", "name": "Taki Velasquez", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "thomas-montemolin", "name": "Thomas Montemolin", "group": "", "ageGroup": "Kids", "role": "", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "timothy-mochi", "name": "Timothy (Mochi)", "group": "", "ageGroup": "Kids", "role": "", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "timothy-casabuena", "name": "Timothy Casabuena", "group": "", "ageGroup": "Kids", "role": "", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "xavier", "name": "Xavier", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "zachy-dolotallas", "name": "Zachy Dolotallas", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "zayne-keniel-villalobos", "name": "Zayne Keniel Villalobos", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "zhanie-dato", "name": "Zhanie Dato", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Dulong Bayan", "contact": "", "address": "Dulong Bayan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "aiza-roque", "name": "Aiza Roque", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "angie-jaro", "name": "Angie Jaro", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "catherine-naui", "name": "Catherine Naui", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "BF Homes Parañaque", "contact": "", "address": "BF Homes Parañaque", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "cristina-arenio", "name": "Cristina Arenio", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 1 Bacoor, Cavite", "contact": "", "address": "Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "diana-casabuena", "name": "Diana Casabuena", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "diane-manuel", "name": "Diane Manuel", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Bahayang Pag-Asa, Imus, Cavite", "contact": "", "address": "Bahayang Pag-Asa, Imus, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "editha-alvarez", "name": "Editha Alvarez", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Timbang Compound, Mambog, Bacoor, Cavite", "contact": "", "address": "Timbang Compound, Mambog, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "emerlinda-arevalo", "name": "Emerlinda Arevalo", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Mambog 2, Bacoor, Cavite", "contact": "", "address": "Mambog 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "evelynda-medina", "name": "Evelynda Medina", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "francisca-aserios", "name": "Francisca Aserios", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gee-balmeo", "name": "Gee Balmeo", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jane-dioso", "name": "Jane Dioso", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "El Grande Homes, Molino 6, Bacoor, Cavite", "contact": "", "address": "El Grande Homes, Molino 6, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jeanette-dordas", "name": "Jeanette Dordas", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Mambog 4, Bacoor Cavite", "contact": "", "address": "Mambog 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joly-veluz", "name": "Joly Veluz", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Progressive 8, Molino 1, Bacoor, Cavite", "contact": "", "address": "Progressive 8, Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jon-jon-san-agustin", "name": "Jon Jon San Agustin", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jonalyn-baran", "name": "Jonalyn Baran", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 1, Bacoor, Cavite", "contact": "", "address": "Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joy-lataoan", "name": "Joy Lataoan", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "San Nicolas 3, Bacoor, Cavite", "contact": "", "address": "San Nicolas 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lourdes-rafael", "name": "Lourdes Rafael", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Soldiers Hills 4, Molino 4, Bacoor Cavite", "contact": "", "address": "Soldiers Hills 4, Molino 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lourdes-sioco", "name": "Lourdes Sioco", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Mambog 3, Bacoor, Cavite", "contact": "", "address": "Mambog 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mae-lavapie", "name": "Mae Lavapie", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mercy-nicolas", "name": "Mercy Nicolas", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mercy-oliva", "name": "Mercy Oliva", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "merlita-lopez", "name": "Merlita Lopez", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nena-castillo", "name": "Nena Castillo", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nita-baisas", "name": "Nita Baisas", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "noralyn-morales", "name": "Noralyn Morales", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "1225 Maliksi 3, Bacoor", "contact": "", "address": "1225 Maliksi 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "perlyn-dela-cerna", "name": "Perlyn Dela Cerna", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rhea-andales", "name": "Rhea Andales", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Soldiers Hills 4, Molino 4, Bacoor Cavite", "contact": "", "address": "Soldiers Hills 4, Molino 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "arturo-veluz", "name": "Arturo Veluz", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Progressive 8, Molino 1, Bacoor, Cavite", "contact": "", "address": "Progressive 8, Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "denver-garcia", "name": "Denver Garcia", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ed-custer-balmeo", "name": "Ed Custer Balmeo", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "edgar-alvarez", "name": "Edgar Alvarez", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Timbang Compound, Mambog, Bacoor, Cavite", "contact": "", "address": "Timbang Compound, Mambog, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "francis-baisas", "name": "Francis Baisas", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "imman-dolotallas", "name": "Imman Dolotallas", "group": "Men", "ageGroup": "Men", "role": "Volunteer", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joel-symphony-dioso", "name": "Joel Symphony Dioso", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "El Grande Homes, Molino 6, Bacoor, Cavite", "contact": "", "address": "El Grande Homes, Molino 6, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jorge-roque", "name": "Jorge Roque", "group": "Men", "ageGroup": "Men", "role": "Volunteer", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "manny-morales-nonong", "name": "Manny Morales - Nonong", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "1225 Maliksi 3, Bacoor", "contact": "", "address": "1225 Maliksi 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "melencio-montemolin", "name": "Melencio Montemolin", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "melvin-casabuena", "name": "Melvin Casabuena", "group": "Men", "ageGroup": "Men", "role": "Volunteer", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "moneth-arenio", "name": "Moneth Arenio", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rene-dordas", "name": "Rene Dordas", "group": "Men", "ageGroup": "Men", "role": "Volunteer", "area": "Mambog 4, Bacoor Cavite", "contact": "", "address": "Mambog 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ricardo-acosta", "name": "Ricardo Acosta", "group": "Men", "ageGroup": "Men", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rocell-palmera", "name": "Rocell Palmera", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rocky-troy-naui", "name": "Rocky Troy Naui", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "BF Homes Parañaque", "contact": "", "address": "BF Homes Parañaque", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "alwyn-marchan", "name": "Alwyn Marchan", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "april-joy-adi", "name": "April Joy Adi", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "arnel-saragosa", "name": "Arnel Saragosa", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "berea-ramos", "name": "Berea Ramos", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Green Breeze, Bayanan, Bacoor, Cavite", "contact": "", "address": "Green Breeze, Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "carlo-louie-rama-abas", "name": "Carlo Louie Rama Abas", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "cristina-dato", "name": "Cristina Dato", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "dan-morales", "name": "Dan Morales", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "1225 Maliksi 3, Bacoor", "contact": "", "address": "1225 Maliksi 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "denzel-lauzon", "name": "Denzel Lauzon", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eulhiz-vega", "name": "Eulhiz Vega", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "floricar-abas", "name": "Floricar Abas", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2, Bacoor, Cavite", "contact": "", "address": "Molino 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "genesis-veluz", "name": "Genesis Veluz", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Progressive Village, Molino I, Bacoor, Cavite", "contact": "", "address": "Progressive Village, Molino I, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "geo-malinis", "name": "Geo Malinis", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Mambog 1, Bacoor, Cavite", "contact": "", "address": "Mambog 1, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gezel-ruth-yap", "name": "Gezel Ruth Yap", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "San Nicolas 1, Bacoor Cavite", "contact": "", "address": "San Nicolas 1, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jemalyn-marchan", "name": "Jemalyn Marchan", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "john-carlo-dela-cruz", "name": "John Carlo Dela Cruz", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Navotas", "contact": "", "address": "Navotas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joven-vega", "name": "Joven Vega", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "julius-syfu", "name": "Julius Syfu", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "karlo-morales", "name": "Karlo Morales", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "1225 Maliksi 3, Bacoor", "contact": "", "address": "1225 Maliksi 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kate-tupaz", "name": "Kate Tupaz", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kean-rian-benting", "name": "Kean Rian Benting", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "keith-son-martinez", "name": "Keith Son Martinez", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "San Nicolas 3, Bacoor, Cavite", "contact": "", "address": "San Nicolas 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kim-nicol", "name": "Kim Nicol", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "maico", "name": "Maico", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Laspinas", "contact": "", "address": "Laspinas", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "miguel-morales", "name": "Miguel Morales", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "1225 Maliksi 3, Bacoor", "contact": "", "address": "1225 Maliksi 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nathaniel-bocaling", "name": "Nathaniel Bocaling", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Langkaan 1 Dasmarinas", "contact": "", "address": "Langkaan 1 Dasmarinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nicole-garcia", "name": "Nicole Garcia", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "patrice-balede", "name": "Patrice Balede", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Soldiers 4, Molino 4 Bacoor, Cavite", "contact": "", "address": "Soldiers 4, Molino 4 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "peng-lb", "name": "Peng LB", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Laspinas", "contact": "", "address": "Laspinas", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "razzel-bocaling", "name": "Razzel Bocaling", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Langkaan 1 Dasmarinas", "contact": "", "address": "Langkaan 1 Dasmarinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rohm-john-fullos", "name": "Rohm John Fullos", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Pasay City", "contact": "", "address": "Pasay City", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shenna-mae-ferrer", "name": "Shenna Mae Ferrer", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "San Nicolas 3, Bacoor, Cavite", "contact": "", "address": "San Nicolas 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sunshine-gezel-ruth-yap", "name": "Sunshine Gezel Ruth Yap", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "San Nicolas 1, Bacoor Cavite", "contact": "", "address": "San Nicolas 1, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "wesley-tumesa-andres", "name": "Wesley Tumesa Andres", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "adrian-dumagtoy", "name": "Adrian Dumagtoy", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Timbang, Mambog 3", "contact": "", "address": "Timbang, Mambog 3", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "aki-roque", "name": "Aki Roque", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "aldrich-montemolin", "name": "Aldrich Montemolin", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "althea-brielle-benavidez", "name": "Althea Brielle Benavidez", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "alyza-manuel", "name": "Alyza Manuel", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Bahayang Pag-Asa Imus, Cavite", "contact": "", "address": "Bahayang Pag-Asa Imus, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "amirah-sales", "name": "Amirah Sales", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "contact": "", "address": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "aquila-ilagan", "name": "Aquila Ilagan", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ariel-abigail-abejar", "name": "Ariel Abigail Abejar", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "San Nicolas 1, Bacoor Cavite", "contact": "", "address": "San Nicolas 1, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "belle", "name": "Belle", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "benjie", "name": "Benjie", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "clyde-mediavillo", "name": "Clyde Mediavillo", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eddard-shailene-badi", "name": "Eddard Shailene Badi", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "contact": "", "address": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "edmond", "name": "Edmond", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Timbang, Mambog 3", "contact": "", "address": "Timbang, Mambog 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "edward-pelayo", "name": "Edward Pelayo", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Timbang, Mambog 3", "contact": "", "address": "Timbang, Mambog 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eirham-casilao", "name": "Eirham Casilao", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "empress-manuel", "name": "Empress Manuel", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eric-timbang", "name": "Eric (Timbang)", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "florence-zara-veluz", "name": "Florence Zara Veluz", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Progressive 8, Molino 1, Bacoor, Cavite", "contact": "", "address": "Progressive 8, Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "francheska-ramos", "name": "Francheska Ramos", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Green Breeze, Bayanan, Bacoor, Cavite", "contact": "", "address": "Green Breeze, Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gab-gacuan", "name": "Gab Gacuan", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ghasper-balsamo", "name": "Ghasper Balsamo", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 4", "contact": "", "address": "Molino 4", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ging-ging-butalid", "name": "Ging-ging Butalid", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "grace-joy-baisas", "name": "Grace Joy Baisas", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "haile-symphony-dioso", "name": "Haile Symphony Dioso", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "El Grande Homes, Molino 6, Bacoor, Cavite", "contact": "", "address": "El Grande Homes, Molino 6, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "harmony-anne-dioso", "name": "Harmony Anne Dioso", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "El Grande Homes, Molino 6, Bacoor, Cavite", "contact": "", "address": "El Grande Homes, Molino 6, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "herlyn-yubili", "name": "Herlyn Yubili", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "hymn-cedric-dioso", "name": "Hymn Cedric Dioso", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "El Grande Homes, Molino 6, Bacoor, Cavite", "contact": "", "address": "El Grande Homes, Molino 6, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ian-carilla-casabuena", "name": "Ian Carilla Casabuena", "group": "Kids", "ageGroup": "Kids", "role": "Member", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "isabella-veluz", "name": "Isabella Veluz", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Progressive 8, Molino 1, Bacoor, Cavite", "contact": "", "address": "Progressive 8, Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jason", "name": "Jason", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jayme-peralta", "name": "Jayme Peralta", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Pampanga", "contact": "", "address": "Pampanga", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jayson-eligoyo", "name": "Jayson Eligoyo", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Green Valley, Molino 2, Bacoor, Cavite", "contact": "", "address": "Green Valley, Molino 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "justine-baisas", "name": "Justine Baisas", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "justinne-rones", "name": "Justinne Rones", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kharl-creer", "name": "Kharl Creer", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Mambog 3", "contact": "", "address": "Mambog 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "killua-navidad", "name": "Killua Navidad", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "San Nicolas 1, Bacoor Cavite", "contact": "", "address": "San Nicolas 1, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kris-san-agustin", "name": "Kris San Agustin", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Progressive 3, Bayanan, Bacoor, Cavite", "contact": "", "address": "Progressive 3, Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "leona-barnett", "name": "Leona Barnett", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lewin-misagal", "name": "Lewin Misagal", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 1", "contact": "", "address": "Molino 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "macky-lataoan", "name": "Macky Lataoan", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "San Nicolas 3, Bacoor, Cavite", "contact": "", "address": "San Nicolas 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "madi-peralta", "name": "Madi Peralta", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Pampanga", "contact": "", "address": "Pampanga", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "megan-tuppal", "name": "Megan Tuppal", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "milca-arenio", "name": "Milca Arenio", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 1 Bacoor, Cavite", "contact": "", "address": "Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nico-reyes", "name": "Nico Reyes", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molave St. Meadowood Executive Village Panapaan 6", "contact": "", "address": "Molave St. Meadowood Executive Village Panapaan 6", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "prince-justinne-ramos", "name": "Prince Justinne Ramos", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "raine-culiat", "name": "Raine Culiat", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "raniel-fernandez", "name": "Raniel Fernandez", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Progressive 6, Bayanan, Bacoor", "contact": "", "address": "Progressive 6, Bayanan, Bacoor", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rebecca-veluz", "name": "Rebecca Veluz", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Progressive Village, Molino I, Bacoor, Cavite", "contact": "", "address": "Progressive Village, Molino I, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rhenzey-obina-intela", "name": "Rhenzey Obina Intela", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rich-benedette-parducho", "name": "Rich Benedette Parducho", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rich-parducho", "name": "Rich Parducho", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ronnalyn-leigh-villanueva", "name": "Ronnalyn Leigh Villanueva", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sean-jacob-roque", "name": "Sean Jacob Roque", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "serafina-dela-riva", "name": "Serafina dela Riva", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Dulong Bayan Bacoor, Cavite", "contact": "", "address": "Dulong Bayan Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "zara-florence-veluz", "name": "Zara Florence Veluz", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Progressive 8, Molino 1, Bacoor, Cavite", "contact": "", "address": "Progressive 8, Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "zoe-veluz", "name": "Zoe Veluz", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Progressive 8, Molino 1, Bacoor, Cavite", "contact": "", "address": "Progressive 8, Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "angelica-ilagan", "name": "Angelica Ilagan", "group": "Ladies", "ageGroup": "Ladies", "role": "Pastor's Wife", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "cheng-yap", "name": "Cheng Yap", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "elpejane-rabanes", "name": "Elpejane Rabanes", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jhyn-panganiban", "name": "Jhyn Panganiban", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jocelyn-quiamson", "name": "Jocelyn Quiamson", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Molino 1, Bacoor, Cavite", "contact": "", "address": "Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lhen-montemolin", "name": "Lhen Montemolin", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lory-flores", "name": "Lory Flores", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ma-claudia-cueto", "name": "Ma Claudia Cueto", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Real 2, Bacoor", "contact": "", "address": "Real 2, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "myra-concepcion", "name": "Myra Concepcion", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nena-peralta", "name": "Nena Peralta", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Pasay", "contact": "", "address": "Pasay", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rina-ogale", "name": "Rina Ogale", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Paliparan 3", "contact": "", "address": "Paliparan 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rosalinda-alamon", "name": "Rosalinda Alamon", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Molino 1, Bacoor Cavite", "contact": "", "address": "Molino 1, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shiela-sales", "name": "Shiela Sales", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "contact": "", "address": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "vina-mamerto", "name": "Vina Mamerto", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "dong-flores", "name": "Dong Flores", "group": "Men", "ageGroup": "Men", "role": "Volunteer", "area": "Bayanan, Bacoor Cavite", "contact": "", "address": "Bayanan, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jayson-lavapie", "name": "Jayson Lavapie", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jigs-cano", "name": "Jigs Cano", "group": "Men", "ageGroup": "Men", "role": "Elder", "area": "Panapaan 1", "contact": "", "address": "Panapaan 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "perry-ogale", "name": "Perry Ogale", "group": "Men", "ageGroup": "Men", "role": "Elder", "area": "Paliparan 3", "contact": "", "address": "Paliparan 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "angelo-cueto", "name": "Angelo Cueto", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Real 2, Bacoor", "contact": "", "address": "Real 2, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "caila-lauzon", "name": "Caila Lauzon", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "christian-torres", "name": "Christian Torres", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "delmar-villalobos", "name": "Delmar Villalobos", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "dianne-nery", "name": "Dianne Nery", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Buhay na Tubig Imus", "contact": "", "address": "Buhay na Tubig Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eracel-marasigan", "name": "Eracel Marasigan", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gianne-louise-tolentino", "name": "Gianne Louise Tolentino", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jeremi-quiamson", "name": "Jeremi Quiamson", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Molino 1, Bacoor, Cavite", "contact": "", "address": "Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jhomar-cabiles", "name": "Jhomar Cabiles", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jigs-nery", "name": "Jigs Nery", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "john-marlon-de-castro", "name": "John Marlon De Castro", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "john-michael-rivera", "name": "John Michael Rivera", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jomar-bagamasbad", "name": "Jomar Bagamasbad", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Dulong Bayan", "contact": "", "address": "Dulong Bayan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "katreen-cabiles", "name": "Katreen Cabiles", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "San Nicoclas 1", "contact": "", "address": "San Nicoclas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kevin-canaynay", "name": "Kevin Canaynay", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "krista-satana", "name": "Krista Satana", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mark-lavapie", "name": "Mark Lavapie", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Buhay na Tubig, Imus", "contact": "", "address": "Buhay na Tubig, Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mayce-rivera", "name": "Mayce Rivera", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Kawit", "contact": "", "address": "Kawit", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nikki-juntilla", "name": "Nikki Juntilla", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "San Nicoclas 1", "contact": "", "address": "San Nicoclas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rencel-de-castro", "name": "Rencel De Castro", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ritchelle-vera-nunez", "name": "Ritchelle Vera Nuñez", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "robert-flores", "name": "Robert Flores", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shai-leuterio", "name": "Shai Leuterio", "group": "Yamo", "ageGroup": "Yamo", "role": "Leader", "area": "Dasmarinas", "contact": "", "address": "Dasmarinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "aizell-mariano", "name": "Aizell Mariano", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ameer-dela-pena", "name": "Ameer Dela Peña", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Buhay na Tubig, Imus", "contact": "", "address": "Buhay na Tubig, Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gwen-juntilla", "name": "Gwen Juntilla", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "San Nicoclas 1", "contact": "", "address": "San Nicoclas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "irah-isabelle-ogale", "name": "Irah Isabelle Ogale", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Paliparan 3", "contact": "", "address": "Paliparan 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jaylourd-jaro", "name": "Jaylourd Jaro", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 1, Bacoor, Cavite", "contact": "", "address": "Molino 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jeselle-mae-ogale", "name": "Jeselle Mae Ogale", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Paliparan 3", "contact": "", "address": "Paliparan 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jhovie-sarmiento", "name": "Jhovie Sarmiento", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Maliksi 1", "contact": "", "address": "Maliksi 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "john-cedric-seblario", "name": "John Cedric Seblario", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Blk 3 Lot 5 Emerald St. Citihomes Subd. Molino 4 Bacoor Cavite", "contact": "", "address": "Blk 3 Lot 5 Emerald St. Citihomes Subd. Molino 4 Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kobe-anese", "name": "Kobe Anese", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lauryn-badi", "name": "Lauryn Badi", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "contact": "", "address": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "primo-sales", "name": "Primo Sales", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "contact": "", "address": "B11 L8 Galicia st. Bellazona Aragon Subd.Bgy Molino 3 Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "princess-jennille-manuel", "name": "Princess Jennille Manuel", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Bayanan", "contact": "", "address": "Bayanan", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "richa-thea-montemolin", "name": "Richa Thea Montemolin", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "richo-ezekiel-parducho", "name": "Richo Ezekiel Parducho", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "sabrina-limcolioc", "name": "Sabrina Limcolioc", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Buhay na Tubig, Imus", "contact": "", "address": "Buhay na Tubig, Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "samantha-dupa", "name": "Samantha Dupa", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "San Nicolas 3", "contact": "", "address": "San Nicolas 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "thea-montemolin", "name": "Thea Montemolin", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 3, Bacoor Cavite", "contact": "", "address": "Molino 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "yancy-caduada", "name": "Yancy Caduada", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Paliparan 3", "contact": "", "address": "Paliparan 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "alisha-fayre-arenio", "name": "Alisha Fayre Arenio", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Molino 1 Bacoor, Cavite", "contact": "", "address": "Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "annabelle-dumagtoy", "name": "Annabelle Dumagtoy", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Timbang, Mambog 3", "contact": "", "address": "Timbang, Mambog 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "airene-jane-ablay", "name": "Airene Jane Ablay", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ligas 1, Bacoor, Cavite", "contact": "", "address": "Ligas 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ashaena-dancel", "name": "Ashaena Dancel", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Mambog 4, Bacoor, Cavite", "contact": "", "address": "Mambog 4, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "carlo-kevin-pecson", "name": "Carlo Kevin Pecson", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Hoteliers Village, Bayanan Bacoor, Cavite", "contact": "", "address": "Hoteliers Village, Bayanan Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "cathyrine-inguillo", "name": "Cathyrine Inguillo", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Villa Arencia Mambog 3, Bacoor", "contact": "", "address": "Villa Arencia Mambog 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "christine-joy-bertolano", "name": "Christine Joy Bertolano", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "San Nicolas 1, Bacoor Cavite", "contact": "", "address": "San Nicolas 1, Bacoor Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "calvin-kian-ursua", "name": "Calvin Kian Ursua", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Niog 2", "contact": "", "address": "Niog 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "fiona-louisse-dioneda", "name": "Fiona Louisse Dioneda", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Talaba 1, Bacoor", "contact": "", "address": "Talaba 1, Bacoor", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "francis-chito-yu", "name": "Francis Chito Yu", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Pasay City", "contact": "", "address": "Pasay City", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "gale-abishai-arenio", "name": "Gale Abishai Arenio", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 1 Bacoor, Cavite", "contact": "", "address": "Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "james-jared-tan-dela-cruz", "name": "James Jared Tan Dela Cruz", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jan-mark-jaro", "name": "Jan Mark Jaro", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jelyn-dela-cruz", "name": "Jelyn Dela Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jem-dela-cruz", "name": "Jem Dela Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Molino 6", "contact": "", "address": "Molino 6", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jemalyn-tan-campos", "name": "Jemalyn Tan Campos", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jennel-marie-tan", "name": "Jennel Marie Tan", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 6", "contact": "", "address": "Molino 6", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jennelyn-abas", "name": "Jennelyn Abas", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2, Bacoor, Cavite", "contact": "", "address": "Molino 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jenniel-campos", "name": "Jenniel Campos", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jerica-dioneda", "name": "Jerica Dioneda", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Talaba 2", "contact": "", "address": "Talaba 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jomar-melitante", "name": "Jomar Melitante", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Progressive 3, Bayanan, Bacoor, Cavite", "contact": "", "address": "Progressive 3, Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joshua-cabaguing", "name": "Joshua Cabaguing", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "julie-ann-abas", "name": "Julie Ann Abas", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2, Bacoor, Cavite", "contact": "", "address": "Molino 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "justin-lebuna", "name": "Justin Lebuna", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jesrylyn-carylle-quiamco", "name": "Jesrylyn Carylle Quiamco", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Navotas City", "contact": "", "address": "Navotas City", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "karen-morales", "name": "Karen Morales", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "1225 Maliksi 3, Bacoor", "contact": "", "address": "1225 Maliksi 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kaye-ablay", "name": "Kaye Ablay", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ligas 2, Bacoor, Cavite", "contact": "", "address": "Ligas 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kersteen-oppen", "name": "Kersteen Oppen", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ligas 1, Bacoor, Cavite", "contact": "", "address": "Ligas 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "king-martin-alvarez", "name": "King Martin Alvarez", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Taguig", "contact": "", "address": "Taguig", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "leonard-saquine", "name": "Leonard Saquine", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2, Bacoor, Cavite", "contact": "", "address": "Molino 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "loida-baglirit", "name": "Loida Baglirit", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "louis-klein-dordas", "name": "Louis Klein Dordas", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Mambog 4, Bacoor Cavite", "contact": "", "address": "Mambog 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "louise-teneil-dordas", "name": "Louise Teneil Dordas", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Mambog 4, Bacoor Cavite", "contact": "", "address": "Mambog 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lucia-quilicol", "name": "Lucia Quilicol", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Greentown Villas 2, Molino 3", "contact": "", "address": "Greentown Villas 2, Molino 3", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "maria-cano", "name": "Maria Cano", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Timbang Compound, Mambog 3, Bacoor Cavite", "contact": "", "address": "Timbang Compound, Mambog 3, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "marita-ablay", "name": "Marita Ablay", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Ligas 1, Bacoor, Cavite", "contact": "", "address": "Ligas 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "marivic-cano", "name": "Marivic Cano", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Timbang Compound, Molino 3 Bacoor, Cavite", "contact": "", "address": "Timbang Compound, Molino 3 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "mario-camacho", "name": "Mario Camacho", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Soldiers Hills, Molino 4, Bacoor Cavite", "contact": "", "address": "Soldiers Hills, Molino 4, Bacoor Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nathan-van-blanco", "name": "Nathan Van Blanco", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Mambog 2, Bacoor, Cavite", "contact": "", "address": "Mambog 2, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nenita-jane-reyes", "name": "Nenita Jane Reyes", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Meadowood, Panapaan 8, Bacoor, Cavite", "contact": "", "address": "Meadowood, Panapaan 8, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "patrick-lawrence-sanchez", "name": "Patrick Lawrence Sanchez", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ligas 1, Bacoor, Cavite", "contact": "", "address": "Ligas 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "precious-leona-dioneda", "name": "Precious Leona Dioneda", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Talaba 1, Bacoor", "contact": "", "address": "Talaba 1, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "prince-rian-oyeman", "name": "Prince Rian Oyeman", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Mambog 4, Bacoor, Cavite", "contact": "", "address": "Mambog 4, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ramchoy-escabal", "name": "Ramchoy Escabal", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "renato-reyes-sr", "name": "Renato Reyes Sr.", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "Meadowood, Panapaan 8, Bacoor, Cavite", "contact": "", "address": "Meadowood, Panapaan 8, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rexie-fullos", "name": "Rexie Fullos", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Sun Valley, Parañaque City", "contact": "", "address": "Sun Valley, Parañaque City", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rhain-abas", "name": "Rhain Abas", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Molino 2 Bacoor, Cavite", "contact": "", "address": "Molino 2 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rhaizel-ablay", "name": "Rhaizel Ablay", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ligas 1, Bacoor, Cavite", "contact": "", "address": "Ligas 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ronel-james-ablay", "name": "Ronel James Ablay", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Ligas 1, Bacoor, Cavite", "contact": "", "address": "Ligas 1, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rosemarie-salazar", "name": "Rosemarie Salazar", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Bayanan Calinga Compund", "contact": "", "address": "Bayanan Calinga Compund", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "roxette-yu", "name": "Roxette Yu", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Pasay City", "contact": "", "address": "Pasay City", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "russel-patricio", "name": "Russel Patricio", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 2", "contact": "", "address": "Molino 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "rency-reyes", "name": "Rency Reyes", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Meadowood, Panapaan 8, Bacoor, Cavite", "contact": "", "address": "Meadowood, Panapaan 8, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shaun-angelo-inguillo", "name": "Shaun Angelo Inguillo", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Villa Arencia Mambog 3, Bacoor", "contact": "", "address": "Villa Arencia Mambog 3, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shiela-salvadora-pecson", "name": "Shiela Salvadora-Pecson", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Hoteliers Village, Bayanan Bacoor, Cavite", "contact": "", "address": "Hoteliers Village, Bayanan Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "shirley-ortega", "name": "Shirley Ortega", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Timbang, Mambog 3", "contact": "", "address": "Timbang, Mambog 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "teresita-espiritu", "name": "Teresita Espiritu", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Maliksi 2", "contact": "", "address": "Maliksi 2", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "trisha-adi", "name": "Trisha Adi", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "wilma-reyes", "name": "Wilma Reyes", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Mambog 4, Bacoor, Cavite", "contact": "", "address": "Mambog 4, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "yuel-bayos", "name": "Yuel Bayos", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Panapaan, Bacoor, Cavite", "contact": "", "address": "Panapaan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jaja-bayos", "name": "Jaja Bayos", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Panapaan, Bacoor, Cavite", "contact": "", "address": "Panapaan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nelson-lataoan", "name": "Nelson Lataoan", "group": "Men", "ageGroup": "Men", "role": "Member", "area": "San Nicolas 3, Bacoor, Cavite", "contact": "", "address": "San Nicolas 3, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "tin-badi", "name": "Tin Badi", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "contact": "", "address": "Block 20 Lot 7 Topaz St. Ridgecrest Summit Brgy. Pasong Buaya 2 Imus, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "delmar-tangonan", "name": "Delmar Tangonan", "group": "Yamo", "ageGroup": "Yamo", "role": "Pastor's Wife", "area": "San Nicolas 1, Bacoor", "contact": "", "address": "San Nicolas 1, Bacoor", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joraine-canaynay", "name": "Joraine Canaynay", "group": "Yamo", "ageGroup": "Yamo", "role": "Volunteer", "area": "BF Laspinas", "contact": "", "address": "BF Laspinas", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "vince-ian-casacbuena", "name": "Vince Ian Casacbuena", "group": "Youth", "ageGroup": "Youth", "role": "Member", "area": "Molino 3", "contact": "", "address": "Molino 3", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "josephine-cruz", "name": "Josephine Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "Pasay City", "contact": "", "address": "Pasay City", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lea-grama", "name": "Lea Grama", "group": "Ladies", "ageGroup": "Ladies", "role": "Lead Pastor's Wife", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "toto-grama", "name": "Toto Grama", "group": "Men", "ageGroup": "Men", "role": "Lead Pastor", "area": "Imus", "contact": "", "address": "Imus", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eder-javier", "name": "Eder Javier", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Maliks 1", "contact": "", "address": "Maliks 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "jhee-juntilla", "name": "Jhee Juntilla", "group": "Ladies", "ageGroup": "Ladies", "role": "Elder", "area": "San Nicolas 1", "contact": "", "address": "San Nicolas 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ashley-hikaru-mamerto", "name": "Ashley Hikaru Mamerto", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Maliks 1", "contact": "", "address": "Maliks 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "ruby-salac", "name": "Ruby Salac", "group": "Ladies", "ageGroup": "Ladies", "role": "Volunteer", "area": "Maliks 1", "contact": "", "address": "Maliks 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "lolit-cruz", "name": "Lolit Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Aniban 1", "contact": "", "address": "Aniban 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "babes-cruz", "name": "Babes Cruz", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Aniban 1", "contact": "", "address": "Aniban 1", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "eleah-francine-salamat", "name": "Eleah Francine Salamat", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Bayanan Bacoor", "contact": "", "address": "Bayanan Bacoor", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "nathan-casil", "name": "Nathan Casil", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Laspinas", "contact": "", "address": "Laspinas", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "airam-cientes", "name": "Airam Cientes", "group": "Youth", "ageGroup": "Youth", "role": "Volunteer", "area": "Laspinas", "contact": "", "address": "Laspinas", "invitedBy": "", "regular": "No", "flagInactive": true, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "brixdon-consumo", "name": "Brixdon Consumo", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "joemer-consumo", "name": "Joemer Consumo", "group": "Yamo", "ageGroup": "Yamo", "role": "Member", "area": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "contact": "", "address": "Ciudad de Strike, Molino 1 Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "kris-ann-joy-nicolas", "name": "Kris Ann Joy Nicolas", "group": "", "ageGroup": "Kids", "role": "Member", "area": "Mambog 3, Timbang, Bacoor, Cavite", "contact": "", "address": "Mambog 3, Timbang, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "tess-paredes-tagotong", "name": "Tess Paredes Tagotong", "group": "Ladies", "ageGroup": "Ladies", "role": "Member", "area": "Bayanan, Bacoor, Cavite", "contact": "", "address": "Bayanan, Bacoor, Cavite", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": true, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "x-leonidres-manzo-yhuna", "name": "Leonidres Manzo (Yhuna)", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": false, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "x-tin-benting", "name": "Tin Benting", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": false, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "x-barchie-ferrer", "name": "Barchie Ferrer", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": false, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "x-karen-and-dan", "name": "Karen and Dan", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": false, "descriptor": null, "thumbnail": "", "enrolledAt": null}, {"id": "x-ablay-fam", "name": "Ablay Fam", "group": "", "ageGroup": "Kids", "role": "", "area": "", "contact": "", "address": "", "invitedBy": "", "regular": "Yes", "flagInactive": false, "fromRoster": false, "descriptor": null, "thumbnail": "", "enrolledAt": null}];
const FOLLOWUP_SEED = {"x-leonidres-manzo-yhuna": {"lastAttended": null, "entries": [{"id": "seed-2", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "jon-jon-san-agustin": {"lastAttended": "2026-09-06", "entries": [{"id": "seed-3", "date": "2026-09-03", "method": "Message", "replied": true, "reply": "hi pastor,\nokay lang naman po kami medyo nabusy lang kaya di naka pag church,but this sunday mag attend kami po.Ty!", "prayer": "", "next": null}]}, "april-joy-adi": {"lastAttended": null, "entries": [{"id": "seed-4", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "yuel-bayos": {"lastAttended": null, "entries": [{"id": "seed-5", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "kean-rian-benting": {"lastAttended": "2026-09-06", "entries": [{"id": "seed-6", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "x-tin-benting": {"lastAttended": "2026-09-06", "entries": [{"id": "seed-7", "date": "2026-09-03", "method": "Message", "replied": true, "reply": "Attended wake service last Sunday Aug 30, 2026. Will attend Church next Sunday", "prayer": "", "next": null}]}, "nico-reyes": {"lastAttended": null, "entries": [{"id": "seed-8", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "tess-paredes-tagotong": {"lastAttended": null, "entries": [{"id": "seed-9", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "francis-chito-yu": {"lastAttended": null, "entries": [{"id": "seed-10", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "king-martin-alvarez": {"lastAttended": null, "entries": [{"id": "seed-11", "date": "2026-09-03", "method": "Message", "replied": true, "reply": "Hindi po, Ptr. Bryan. Nasa TESDA po kasi ako nu'ng sunday.", "prayer": "Successful graduation day, and favorable in finding a new Job", "next": null}]}, "wilma-reyes": {"lastAttended": "2026-09-06", "entries": [{"id": "seed-12", "date": "2026-09-03", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "ricardo-acosta": {"lastAttended": "2026-09-12", "entries": [{"id": "seed-13", "date": "2026-09-03", "method": "Message", "replied": true, "reply": "Hi Pastor Bryan. Good Afternoon! Okay naman po ako currently , dito ako sa San Pablo Laguna katapos lang ng birthday ng pamangkin ko and unwind narin.", "prayer": "Please pray for me Pastor Bryan and ipanalangin niyo rin po ang aking pamilya, pati na rin ang aking mga plano at  trabaho , para sa mga susunod na araw na patuloy kaming gabayan ng panginoon. Salamat", "next": null}]}, "rexie-fullos": {"lastAttended": null, "entries": [{"id": "seed-14", "date": "2026-09-03", "method": "Message", "replied": true, "reply": "Ok lng nman kmi.", "prayer": "Para  sa aking family sana ligtas  araw araw..at good health..\nSalamat sayo  God bless us.", "next": null}]}, "ed-custer-balmeo": {"lastAttended": "2026-09-06", "entries": [{"id": "seed-15", "date": "2026-09-04", "method": "Message", "replied": true, "reply": "God's grace, ok nman po kami,..", "prayer": "Good morning po,, pray po n gumanda n panahon, good health para po sa parents namin ni gee.. Salamat pastor..", "next": null}]}, "arnel-saragosa": {"lastAttended": null, "entries": [{"id": "seed-16", "date": "2026-09-04", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "jonalyn-baran": {"lastAttended": "2026-09-12", "entries": [{"id": "seed-17", "date": "2026-09-09", "method": "Visit", "replied": true, "reply": "BS By Cruz Fam", "prayer": "", "next": null}]}, "x-barchie-ferrer": {"lastAttended": null, "entries": [{"id": "seed-18", "date": "2026-09-10", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}, "x-karen-and-dan": {"lastAttended": null, "entries": [{"id": "seed-19", "date": "2026-09-10", "method": "Message", "replied": true, "reply": "Good morning po! Okay na po si kenji. Waiting nalang po kame madischarge. 🙂 salamat po sa mga prayers! 🙏", "prayer": "Complete Healing for Kenjie", "next": null}]}, "cathyrine-inguillo": {"lastAttended": null, "entries": [{"id": "seed-20", "date": "2026-09-10", "method": "Message", "replied": true, "reply": "Good morning po. Pasensya na po 2 sundays na kami di nkakaattend..", "prayer": "Prayer for healing po. Ilang days na po kasi ako may sakit. And kay Shaun din mag 2 weeks ng may ubo.. healing po samin dalwa.", "next": null}]}, "joy-lataoan": {"lastAttended": null, "entries": [{"id": "seed-21", "date": "2026-09-10", "method": "Message", "replied": true, "reply": "Hi Pastor,thanks sa pagkumusta,ok lng nman po,pilit nilalabanan ang depression at anxiety.Di maiwasang matrigger dhil sa pinagdadaanang challenges.", "prayer": "Requesting prayer sa patuloy na gabay ni Lord pastor.Thank you", "next": null}]}, "x-ablay-fam": {"lastAttended": null, "entries": [{"id": "seed-22", "date": "2026-09-10", "method": "Message", "replied": false, "reply": "", "prayer": "", "next": null}]}};


const state = {
  members: [],
  faceMatcher: null,
  modelsLoaded: false,
  todayKey: dateKey(new Date()),
  attendanceToday: [],
  checkinStream: null,
  enrollStream: null,
  enrollCameraGen: 0,
  enrollCameraStarting: false,
  pendingCapture: null, // {descriptor, thumbnail}
  scanTimer: null,
  bulkFiles: [],
  bulkRunning: false,
  contacts: {},
  followupSettings: { enabled:false, groups:{Kids:true, Youth:true, Yamo:true, Men:true, Ladies:true} },
  memberSubtab: 'directory',
  fuFocus: null,
  fuQuery: '',
  fuChip: 'all',
  fuPeopleLimit: 60,
  fuPageSize: 25,
  fuPages: { due:1, noreply:1, replied:1, back:1 },
  fuSelected: new Set(),
  fuSort: 'status',
  fuSortDir: 'asc',
  fuReportPeriod: 'week',
  fuReportPage: 1,
  memberSort: { key: 'name', dir: 'asc' },
  memberPage: 1,
};
const MEMBERS_PAGE_SIZE = 25;

function dateKey(d){
  const y=d.getFullYear(), m=String(d.getMonth()+1).padStart(2,'0'), day=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${day}`;
}
function fmtDateHeading(d){
  return d.toLocaleDateString(undefined,{weekday:'long', year:'numeric', month:'long', day:'numeric'});
}
function fmtTime(iso){
  return new Date(iso).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'});
}

document.getElementById('headerDate').textContent = fmtDateHeading(new Date());
document.getElementById('reportDate').value = state.todayKey;

// ---------- Tabs ----------
document.querySelectorAll('nav.tabs button').forEach(btn=>{
  btn.addEventListener('click', ()=> switchTab(btn.dataset.tab));
});
function switchTab(tab){
  document.querySelectorAll('nav.tabs button').forEach(b=>b.classList.toggle('active', b.dataset.tab===tab));
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.getElementById('panel-'+tab).classList.add('active');
  if(tab==='checkin'){
    ensureCheckinCamera();
    startScanLoop();
  } else {
    stopScanLoop();
  }
  if(tab!=='members'){
    stopEnrollCamera();
    // panel-enroll and panel-bulk live outside #panel-members in the DOM,
    // so they aren't hidden just by removing 'active' from the members
    // panel above. Explicitly hide them or they stay visible on other tabs.
    document.getElementById('panel-enroll')?.classList.remove('active');
    document.getElementById('panel-bulk')?.classList.remove('active');
  }
  if(tab==='members'){ switchMemberSubtab(state.memberSubtab); }
  if(tab==='followup'){ renderFollowup(); }
  if(tab==='reports'){ loadReportForDate(document.getElementById('reportDate').value); renderFollowupReport(); }
}

function switchMemberSubtab(sub){
  state.memberSubtab = sub;
  document.querySelectorAll('.subtabs button').forEach(b=>b.classList.toggle('active', b.dataset.subtab===sub));
  ['directory','enroll','bulk'].forEach(s=>{
    document.getElementById('panel-'+s).classList.toggle('active', s===sub);
  });
  if(sub==='enroll'){ ensureEnrollCamera(); populateNameDatalist(); } else { stopEnrollCamera(); }
  if(sub==='bulk'){ updateBulkControls(); }
  if(sub==='directory'){ renderMembers(); }
}
document.querySelectorAll('.subtabs button').forEach(btn=>{
  btn.addEventListener('click', ()=> switchMemberSubtab(btn.dataset.subtab));
});
function stopEnrollCamera(){
  // Invalidate any camera request still waiting on getUserMedia so it stops
  // itself on arrival instead of attaching a stream nobody can see or stop.
  state.enrollCameraGen++;
  if(state.enrollStream){
    state.enrollStream.getTracks().forEach(t=>t.stop());
    state.enrollStream = null;
  }
  const video = document.getElementById('enrollVideo');
  if(video) video.srcObject = null;
}
function populateNameDatalist(){
  const dl = document.getElementById('rosterNames');
  if(!dl) return;
  dl.innerHTML = state.members.filter(m=>!m.descriptor).slice().sort((a,b)=>a.name.localeCompare(b.name))
    .map(m=>`<option value="${escapeHtml(m.name)}"></option>`).join('');
}

// ---------- Storage ----------
// Core church data is stored in Supabase only. Browser localStorage is not used
// for members, enrolled faces, attendance, or follow-up records. Local storage
// may still be used elsewhere for non-data preferences such as camera settings.
const storageApi = {
  async get(key){
    if (!supa) throw new Error('Supabase is not configured. Church data cannot be loaded.');
    const { data, error } = await supa.from('kv').select('value').eq('key', key).maybeSingle();
    if (error) throw new Error('Supabase load failed: ' + error.message);
    return data ? { value: JSON.stringify(data.value) } : null;
  },
  async set(key, value){
    if (!supa) throw new Error('Supabase is not configured. Church data cannot be saved.');
    let parsed;
    try { parsed = JSON.parse(value); } catch(e) { parsed = value; }
    const { data, error } = await supa.from('kv').upsert({ key, value: parsed, updated_at: new Date().toISOString() }, { onConflict:'key' }).select('value').single();
    if (error) throw new Error('Supabase save failed: ' + error.message);
    return { value: JSON.stringify(data.value) };
  },
  async remove(key){
    if (!supa) throw new Error('Supabase is not configured. Church data cannot be changed.');
    const { error } = await supa.from('kv').delete().eq('key', key);
    if (error) throw new Error('Supabase delete failed: ' + error.message);
    return true;
  }
};
const usingSharedStorage = !!supa;
if(!supa){ console.error('Supabase is not configured. Core church data requires Supabase.'); }

function rebuildMatcher(){
  if(!state.modelsLoaded){ return; }
  if(state.members.length===0){
    state.faceMatcher = null;
    return;
  }
  const validMembers = state.members.filter(m => Array.isArray(m.descriptor) && m.descriptor.length === 128);
  document.getElementById('memberCountText').textContent = validMembers.length + ' of ' + state.members.length + ' enrolled';
  if(validMembers.length===0){
    state.faceMatcher = null;
    return;
  }
  const labeled = validMembers.map(m =>
    new faceapi.LabeledFaceDescriptors(m.id, [new Float32Array(m.descriptor)])
  );
  state.faceMatcher = new faceapi.FaceMatcher(labeled, MATCH_THRESHOLD);
}

// ---------- Models ----------
async function loadModels(){
  const statusText = document.getElementById('checkinStatusText');
  const dot = document.getElementById('checkinDot');
  const captureBtn = document.getElementById('captureBtn');
  try{
    if(typeof faceapi === 'undefined') throw new Error('face-api.js did not load.');
    statusText.textContent = 'Loading recognition models…';
    dot.classList.add('off');
    captureBtn.disabled = true;
    captureBtn.textContent = 'Loading recognition…';

    await Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
    ]);

    state.modelsLoaded = true;
    rebuildMatcher();
    dot.classList.remove('off');
    statusText.textContent = 'Recognition ready';
    captureBtn.disabled = false;
    captureBtn.textContent = 'Capture Face';
    if(typeof updateBulkControls === 'function') updateBulkControls();
  }catch(e){
    console.error('Recognition model loading failed:', e);
    state.modelsLoaded = false;
    state.faceMatcher = null;
    dot.classList.add('off');
    statusText.textContent = 'Recognition failed to load';
    captureBtn.disabled = true;
    captureBtn.textContent = 'Recognition unavailable';
    const msg = document.getElementById('enrollMsg');
    if(msg) msg.innerHTML = '<div class="msg err">Could not load the face-recognition models. Check your internet connection, then reload the page. Press F12 and open Console if you need the exact error.</div>';
  }
}

function setCheckinStatus(ok, text){
  document.getElementById('checkinDot').classList.toggle('off', !ok);
  document.getElementById('checkinStatusText').textContent = text;
}

// ---------- Cameras ----------
const CHECKIN_CAMERA_STORAGE_KEY = 'church-attendance:checkinCameraId';
const CHECKIN_RES_MODE_KEY = 'church-attendance:checkinResMode'; // '1080p' | '720p' | 'native'

function checkinResMode(){
  return localStorage.getItem(CHECKIN_RES_MODE_KEY) || '1080p';
}

function buildCheckinConstraints(deviceId){
  const base = deviceId
    ? { deviceId:{ exact: deviceId } }
    : {};
  const mode = checkinResMode();
  if(mode === 'native'){
    // Some virtual cameras (DroidCam and similar phone-as-webcam apps) break
    // — showing a green/garbled or frozen frame — when Chrome tries to force
    // them into a resolution/framerate they aren't actually delivering. This
    // mode asks for nothing but the device itself, so the driver just hands
    // over whatever it's already streaming (matching what its own preview
    // shows).
    return { video: base, audio:false };
  }
  if(mode === '720p'){
    return { video:{ ...base, width:{ideal:1280}, height:{ideal:720}, frameRate:{ideal:15,max:30} }, audio:false };
  }
  if(mode === '4k'){
    // For a dedicated 4K UVC webcam. At this resolution a face still has
    // plenty of pixels even well past 10 feet, but it's the heaviest option
    // for both USB bandwidth and the detector below — only use this with an
    // actual 4K-capable camera, not a general laptop webcam.
    return { video:{ ...base, width:{ideal:3840}, height:{ideal:2160}, frameRate:{ideal:15,max:24} }, audio:false };
  }
  return { video:{ ...base, width:{ideal:1920}, height:{ideal:1080}, frameRate:{ideal:15,max:30} }, audio:false };
}

function stopCheckinCamera(){
  if(state.checkinStream){
    state.checkinStream.getTracks().forEach(t=>t.stop());
    state.checkinStream = null;
  }
  const video = document.getElementById('checkinVideo');
  if(video) video.srcObject = null;
}

// Some webcams (including AI-tracking / PTZ-style 4K cams) expose a real
// optical or digital zoom control to the browser via MediaTrackCapabilities.
// If the connected camera has one, show a slider so the zoom level can be
// dialed in to fill the frame at the check-in distance; otherwise hide it.
// Note: this is separate from a camera's own on-device AI auto-framing
// (e.g. OBSBOT's Person Framing) — that's controlled in the manufacturer's
// companion app, not through the browser, and can be left enabled alongside
// this manual control.
function setupCheckinZoomControl(track){
  const row = document.getElementById('checkinZoomRow');
  const slider = document.getElementById('checkinZoomSlider');
  const valLabel = document.getElementById('checkinZoomVal');
  if(!row || !slider || !valLabel) return;
  const caps = track && track.getCapabilities ? track.getCapabilities() : null;
  if(!caps || !caps.zoom || caps.zoom.min === caps.zoom.max){
    row.style.display = 'none';
    slider.oninput = null;
    return;
  }
  const settings = track.getSettings ? track.getSettings() : {};
  slider.min = caps.zoom.min;
  slider.max = caps.zoom.max;
  slider.step = caps.zoom.step || 1;
  slider.value = settings.zoom || caps.zoom.min;
  valLabel.textContent = String(slider.value) + 'x';
  row.style.display = 'flex';
  slider.oninput = ()=>{
    valLabel.textContent = slider.value + 'x';
    track.applyConstraints({ advanced:[{ zoom: Number(slider.value) }] }).catch(e=>{
      console.error('Zoom adjustment failed:', e);
    });
  };
}

async function startCheckinCamera(deviceId){
  const video = document.getElementById('checkinVideo');
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    setCheckinStatus(false, 'Camera requires Chrome on localhost or HTTPS.');
    return;
  }
  try{
    // Request the highest resolution the camera supports up to 1920x1080.
    // A higher-resolution frame means a face standing 10 feet away still
    // covers enough pixels for the recognition model to work with. If the
    // camera (webcam, or a virtual camera like DroidCam) rejects that, fall
    // back to a more modest ask instead of failing check-in entirely.
    // (Native-resolution mode, if enabled, skips this and just takes
    // whatever the device is already outputting — see buildCheckinConstraints.)
    let stream;
    try{
      stream = await navigator.mediaDevices.getUserMedia(buildCheckinConstraints(deviceId));
    }catch(e){
      stream = await navigator.mediaDevices.getUserMedia({
        video:{ ...(deviceId ? {deviceId:{exact:deviceId}} : {}) },
        audio:false
      });
    }
    state.checkinStream = stream;
    video.srcObject = stream;
    await video.play().catch(()=>{});
    const track = stream.getVideoTracks()[0];
    if(track){
      const s = track.getSettings ? track.getSettings() : {};
      console.log('Check-in camera resolution:', s.width, 'x', s.height, '| device:', s.deviceId);
      if(s.deviceId){
        localStorage.setItem(CHECKIN_CAMERA_STORAGE_KEY, s.deviceId);
        const select = document.getElementById('checkinCameraSelect');
        if(select) select.value = s.deviceId;
      }
    }
    setupCheckinZoomControl(track);
    if(state.modelsLoaded) setCheckinStatus(true, 'Scanning…');
    // Device labels are only populated by the browser after a permission
    // grant, so (re)build the dropdown now that we have one.
    populateCheckinCameraList();
  }catch(e){
    console.error('Check-in camera error:', e);
    setCheckinStatus(false, 'Camera access denied — allow camera permission and reload.');
  }
}

async function ensureCheckinCamera(){
  if(state.checkinStream){ return; }
  const savedId = localStorage.getItem(CHECKIN_CAMERA_STORAGE_KEY) || undefined;
  await startCheckinCamera(savedId);
}

async function switchCheckinCamera(deviceId){
  stopScanLoop();
  stopCheckinCamera();
  setCheckinStatus(false, 'Switching camera…');
  await startCheckinCamera(deviceId || undefined);
  startScanLoop();
}

// Lists available cameras (webcams, phone cameras via DroidCam/iVCam/OBS
// virtual cam, etc.) in the Camera dropdown so a specific one can be picked
// instead of whatever the browser defaults to.
async function populateCheckinCameraList(){
  const select = document.getElementById('checkinCameraSelect');
  if(!select || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) return;
  try{
    const devices = await navigator.mediaDevices.enumerateDevices();
    const cams = devices.filter(d=>d.kind === 'videoinput');
    const currentId = state.checkinStream ? state.checkinStream.getVideoTracks()[0]?.getSettings().deviceId : null;
    const savedId = localStorage.getItem(CHECKIN_CAMERA_STORAGE_KEY);
    select.innerHTML = cams.map((d,i)=>
      `<option value="${escapeHtml(d.deviceId)}">${escapeHtml(d.label || ('Camera ' + (i+1)))}</option>`
    ).join('');
    const toSelect = currentId || savedId;
    if(toSelect && cams.some(d=>d.deviceId===toSelect)) select.value = toSelect;
  }catch(e){
    console.error('Could not list cameras:', e);
  }
}

document.getElementById('checkinCameraSelect')?.addEventListener('change', (e)=>{
  switchCheckinCamera(e.target.value);
});
document.getElementById('refreshCamerasBtn')?.addEventListener('click', populateCheckinCameraList);

const resSelect = document.getElementById('checkinResSelect');
if(resSelect){
  resSelect.value = checkinResMode();
  resSelect.addEventListener('change', ()=>{
    localStorage.setItem(CHECKIN_RES_MODE_KEY, resSelect.value);
    const camSelect = document.getElementById('checkinCameraSelect');
    switchCheckinCamera(camSelect ? camSelect.value : undefined);
  });
}

async function ensureEnrollCamera(){
  const video = document.getElementById('enrollVideo');
  if(state.enrollStream || state.enrollCameraStarting){ return; }
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    document.getElementById('enrollMsg').innerHTML = '<div class="msg err">Camera requires HTTPS or localhost. You can still use Upload photo instead.</div>';
    return;
  }
  const gen = ++state.enrollCameraGen;
  state.enrollCameraStarting = true;
  try{
    const stream = await navigator.mediaDevices.getUserMedia({video:{width:480,height:480}, audio:false});
    if(gen !== state.enrollCameraGen){
      // The person left the Enroll tab while the camera was starting.
      stream.getTracks().forEach(t=>t.stop());
      return;
    }
    state.enrollStream = stream;
    video.srcObject = stream;
    await video.play().catch(()=>{});
  }catch(e){
    console.error('Enrollment camera error:', e);
    if(gen === state.enrollCameraGen){
      document.getElementById('enrollMsg').innerHTML = '<div class="msg err">Camera not available — allow camera permission, or use Upload photo instead.</div>';
    }
  }finally{
    state.enrollCameraStarting = false;
  }
}

async function loadMembers(){
  try{
    const res = await storageApi.get('members');
    state.members = res && res.value ? JSON.parse(res.value) : [];
  }catch(e){
    state.members = [];
  }
  // Seed the roster only on a genuine first run. Once the app has saved a
  // member list even once, an empty list means the user deleted everyone —
  // re-seeding then would resurrect every person they just removed.
  let seeded = false;
  try{
    const flag = await storageApi.get('rosterSeeded');
    seeded = !!(flag && flag.value && JSON.parse(flag.value) === true);
  }catch(e){ seeded = false; }

  if(state.members.length === 0 && !seeded){
    state.members = ROSTER_SEED.map(m => ({...m}));
    await saveMembers();
  }
  if(!seeded){
    try{ await storageApi.set('rosterSeeded', JSON.stringify(true)); }catch(e){}
  }
  state.members = state.members.map(m => ({
    ...m,
    ageGroup: m.ageGroup || m.group || 'Kids',
    contact: m.contact || '',
    address: m.address || '',
    invitedBy: m.invitedBy || '',
    regular: m.regular || 'Yes',
    fromRoster: m.fromRoster !== false,
  }));
  rebuildMatcher();
}
async function saveMembers(){
  try{
    const res = await storageApi.set('members', JSON.stringify(state.members));
    if(!res) throw new Error('save failed');
    return true;
  }catch(e){
    return false;
  }
}

// ---------- Follow-up data ----------
// state.contacts: { memberId: { lastAttended: 'YYYY-MM-DD'|null, entries: [...] } }
async function loadFollowup(){
  try{
    const res = await storageApi.get('followupContacts');
    state.contacts = res && res.value ? JSON.parse(res.value) : {};
  }catch(e){
    state.contacts = {};
  }
  try{
    const sr = await storageApi.get('followupSettings');
    if(sr && sr.value){
      const parsed = JSON.parse(sr.value);
      state.followupSettings = {
        enabled: parsed.enabled !== false,
        groups: {Kids:true, Youth:true, Yamo:true, Men:true, Ladies:true, ...(parsed.groups||{})}
      };
    }
  }catch(e){}
  renderFollowupSettings();
}
async function saveFollowupSettings(){
  try{
    return !!(await storageApi.set('followupSettings', JSON.stringify(state.followupSettings)));
  }catch(e){ return false; }
}
function fuGroupName(m){ return String(m && (m.ageGroup || m.group) || '').trim(); }
function fuAutoGroupEnabled(m){
  const g=fuGroupName(m);
  return !!(g && state.followupSettings.groups[g] && state.followupSettings.enabled);
}
function renderFollowupSettings(){
  const toggle=document.getElementById('fuAutoEnabled');
  const wrap=document.getElementById('fuAutoGroupsWrap');
  const grid=document.getElementById('fuAutoGroups');
  if(!toggle || !grid) return;
  toggle.checked=state.followupSettings.enabled !== false;
  if(wrap) wrap.style.opacity=toggle.checked?'1':'.55';
  const groups=['Kids','Youth','Yamo','Men','Ladies'];
  grid.innerHTML=groups.map(g=>'<div class="fu-group-option '+(state.followupSettings.groups[g]?'':'off')+'"><span>'+g+'</span><label class="fu-toggle"><input type="checkbox" data-fu-auto-group="'+g+'" '+(state.followupSettings.groups[g]?'checked':'')+'><span></span></label></div>').join('');
  grid.querySelectorAll('[data-fu-auto-group]').forEach(cb=>cb.addEventListener('change',async()=>{
    state.followupSettings.groups[cb.dataset.fuAutoGroup]=cb.checked;
    cb.closest('.fu-group-option')?.classList.toggle('off',!cb.checked);
    const ok=await saveFollowupSettings();
    if(!ok) alert('Could not save automatic follow-up settings.');
    else { if(cb.checked) await autoLogSundayAbsences(true); renderFollowup(); }
  }));
  toggle.onchange=async()=>{
    state.followupSettings.enabled=toggle.checked;
    if(wrap) wrap.style.opacity=toggle.checked?'1':'.55';
    const ok=await saveFollowupSettings();
    if(!ok){ alert('Could not save automatic follow-up settings.'); return; }
    if(toggle.checked) await autoLogSundayAbsences(true);
    renderFollowup();
  };
}
async function saveFollowup(){
  try{
    const res = await storageApi.set('followupContacts', JSON.stringify(state.contacts));
    return !!res;
  }catch(e){
    return false;
  }
}
// Attendance is tracked separately from follow-up. A face scan should NOT
// create a follow-up record. It only updates the person's last-attended date.
async function markFollowupAttendance(memberId, dKey, viaCheckin){
  const r = state.contacts[memberId] || { lastAttended: null, entries: [] };
  const copy = { lastAttended: r.lastAttended, entries: Array.isArray(r.entries) ? r.entries.slice() : [] };
  if(!copy.lastAttended || dKey > copy.lastAttended) copy.lastAttended = dKey;
  state.contacts[memberId] = copy;
  await saveFollowup();
}

// Automatically create a follow-up record for regular members who were absent
// from ALL Sunday services. This runs only after the Sunday services are over
// (6:00 PM Sunday onward, or any time Monday-Saturday).
async function autoLogSundayAbsences(manual){
  const say = text => { if(manual) alert(text); };
  if(state.followupSettings.enabled === false) return say('Automatic follow-up is turned off.');
  const now = new Date();
  const day = now.getDay();
  if(day === 0 && now.getHours() < 18) return say('Sunday absences are added from 6:00 PM on Sunday.');

  const sunday = new Date(now);
  if(day === 0) sunday.setDate(sunday.getDate() - 0);
  else sunday.setDate(sunday.getDate() - day);
  const sundayKey = dateKey(sunday);
  try{
    const cleared = await storageApi.get('followupClearedSunday');
    if(!manual && cleared && sundayKey <= JSON.parse(cleared.value)) return;
    if(manual && cleared) await storageApi.remove('followupClearedSunday');
  }catch(e){ return say('Could not check Supabase. Check your connection, then try again.'); }
  const attendance = await loadAttendance(sundayKey);
  // No records at all usually means attendance was not taken, not that everyone was absent.
  if(!attendance.length) return say('No attendance is recorded for Sunday ' + sundayKey + ', so no absences were added.');
  const present = new Set((attendance || []).map(r=>String(r.id)));
  let changed = false, added = 0;

  for(const m of state.members){
    // Automatic absence follow-up is for regular members in enabled groups.
    if(String(m.regular || 'Yes').toLowerCase() !== 'yes') continue;
    if(!fuAutoGroupEnabled(m)) continue;
    if(present.has(String(m.id))) continue;

    const r = state.contacts[m.id] || { lastAttended:null, entries:[] };
    const entries = Array.isArray(r.entries) ? r.entries.slice() : [];
    const alreadyLogged = entries.some(e => fuIsContact(e) && e.date === sundayKey);
    if(alreadyLogged) continue;

    entries.push({
      id:'sa'+Date.now()+'-'+String(m.id),
      date:sundayKey,
      method:'Sunday Absence',
      replied:false,
      reply:'',
      prayer:'',
      next:null,
      automatic:true
    });
    state.contacts[m.id] = { lastAttended:r.lastAttended || null, entries };
    changed = true;
    added++;
  }

  if(changed && !await saveFollowup()) return say('Could not save the follow-ups. Please try again.');
  say(added ? added + ' absence follow-up(s) added for Sunday ' + sundayKey + '.' : 'No new absences to add for Sunday ' + sundayKey + '.');
}

const SUNDAY_SERVICES = ['8:45 AM','10:30 AM','4:00 PM'];
// A person counts once: in the same service, or in only one of the Sunday services that day.
function earlierCheckin(list, id, service){
  return list.find(r=>String(r.id)===String(id) &&
    (r.service===service || (SUNDAY_SERVICES.includes(service) && SUNDAY_SERVICES.includes(r.service))));
}
async function loadAttendance(dKey){
  try{
    const res = await storageApi.get('attendance:'+dKey);
    return res && res.value ? JSON.parse(res.value) : [];
  }catch(e){
    return [];
  }
}
async function saveAttendance(dKey, records){
  try{
    await storageApi.set('attendance:'+dKey, JSON.stringify(records));
    const indexRes = await storageApi.get('attendanceDates');
    let dates = [];
    try { dates = indexRes && indexRes.value ? JSON.parse(indexRes.value) : []; } catch(e) {}
    if(!dates.includes(dKey)){
      dates.push(dKey);
      dates.sort();
      await storageApi.set('attendanceDates', JSON.stringify(dates));
    }
    return true;
  }catch(e){
    return false;
  }
}

// ---------- Check-in scanning ----------
function startScanLoop(){
  stopScanLoop();
  state.scanTimer = setInterval(async ()=>{
    if(state.scanBusy) return;
    state.scanBusy = true;
    try{ await scanFrame(); } finally{ state.scanBusy = false; }
  }, 700);
}
function stopScanLoop(){
  if(state.scanTimer){ clearInterval(state.scanTimer); state.scanTimer=null; }
  clearCheckinOverlay();
}
// Clears the box overlay — used when scanning stops or no faces are seen.
function clearCheckinOverlay(){
  const canvas = document.getElementById('checkinOverlay');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  ctx && ctx.clearRect(0, 0, canvas.width, canvas.height);
}

// Draws a box + label per detected face on top of the mirrored check-in
// video. `items` is [{box, label, matched}], where box is a face-api Box
// in native video-pixel coordinates (NOT the mirrored display coordinates).
function drawCheckinOverlay(items){
  const canvas = document.getElementById('checkinOverlay');
  const video = document.getElementById('checkinVideo');
  if(!canvas || !video || !video.videoWidth) return;
  const containerW = video.clientWidth;
  const containerH = video.clientHeight;
  if(!containerW || !containerH) return;

  const dpr = window.devicePixelRatio || 1;
  canvas.width = containerW * dpr;
  canvas.height = containerH * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, containerW, containerH);
  if(!items.length) return;

  // The video element uses object-fit:cover inside a fixed-aspect box, so a
  // native video pixel maps to the displayed box via a uniform "cover" scale
  // plus a crop offset (whichever axis overflows the box gets centered and
  // cropped). Faces are detected in native (unmirrored) video coordinates.
  const scale = Math.max(containerW / video.videoWidth, containerH / video.videoHeight);
  const offsetX = (video.videoWidth * scale - containerW) / 2;
  const offsetY = (video.videoHeight * scale - containerH) / 2;

  ctx.lineWidth = 2;
  ctx.font = '600 12px Inter, sans-serif';
  ctx.textBaseline = 'top';

  items.forEach(({box, label, matched})=>{
    const rawX = box.x * scale - offsetX;
    const rawY = box.y * scale - offsetY;
    const w = box.width * scale;
    const h = box.height * scale;
    // The <video> is CSS-mirrored (transform:scaleX(-1)) but this canvas is
    // not, so flip the x position manually — this keeps text readable
    // instead of being mirrored backwards along with the box.
    const x = containerW - rawX - w;
    const y = rawY;
    const color = matched ? '#6F8B63' : '#C8963E'; // sage = matched, gold = unrecognized face
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, w, h);
    if(label){
      const padX = 6;
      const textW = ctx.measureText(label).width + padX * 2;
      const labelY = Math.max(0, y - 18);
      ctx.fillStyle = color;
      ctx.fillRect(x, labelY, textW, 18);
      ctx.fillStyle = '#1B2A41';
      ctx.fillText(label, x + padX, labelY + 3);
    }
  });
}

async function scanFrame(){
  if(!state.modelsLoaded || !state.faceMatcher){
    clearCheckinOverlay();
    if(state.modelsLoaded) document.getElementById('checkinStatusText').textContent = 'No faces ready to scan. In Members, enroll a face first.';
    return;
  }
  const video = document.getElementById('checkinVideo');
  if(!video.videoWidth) return;
  const today = dateKey(new Date());
  if(today !== state.todayKey){
    state.todayKey = today;
    state.attendanceToday = await loadAttendance(today);
    renderTodayList();
  }
  let detections;
  try{
    detections = await faceapi.detectAllFaces(video, CHECKIN_DETECT_OPTS()).withFaceLandmarks().withFaceDescriptors();
  }catch(e){
    console.error('Face scan failed:', e);
    document.getElementById('checkinStatusText').textContent = 'Scan error: ' + (e.message || 'unknown');
    return;
  }

  // Live feedback: how many faces the camera currently sees, regardless of
  // whether they match an enrolled member. Handy while positioning the
  // camera / testing distance — if this stays at 0 for someone standing
  // where you expect, the camera/detector settings need adjusting before
  // matching will ever succeed.
  const statusText = document.getElementById('checkinStatusText');
  if(statusText){
    statusText.textContent = detections.length
      ? detections.length + ' face' + (detections.length>1?'s':'') + ' in frame — scanning…'
      : 'Scanning…';
  }

  // Resolve a match for every detected face up front so the same result can
  // drive both the overlay boxes and the attendance-recording logic below.
  const service = document.getElementById('checkinService').value;
  const overlayItems = detections.map(d=>{
    const match = state.faceMatcher.findBestMatch(d.descriptor);
    const member = match.label === 'unknown' ? null : state.members.find(m=>m.id===match.label);
    return { box: d.detection.box, matched: !!member, label: member ? member.name : 'Unrecognized', member };
  });
  drawCheckinOverlay(overlayItems);

  if(!detections.length) return;

  let changed = false;
  for(const item of overlayItems){
    const member = item.member;
    if(!member) continue;
    const already = earlierCheckin(state.attendanceToday, member.id, service);
    if(already) continue;
    if(state.removedCheckins?.has(state.todayKey+'|'+member.id+'|'+service)) continue;
    const record = {
      id: member.id, name: member.name, group: member.ageGroup || member.group || '',
      contact: member.contact || '', address: member.address || '', invitedBy: member.invitedBy || '',
      ageGroup: member.ageGroup || member.group || '', regular: member.regular || 'Yes',
      service, dateAttended: state.todayKey, time: new Date().toISOString()
    };
    state.attendanceToday.push(record);
    changed = true;
    showToast('Welcome, ' + member.name);
    await markFollowupAttendance(member.id, state.todayKey, true);
    if(document.getElementById('panel-followup').classList.contains('active')) renderFollowup();
  }
  if(changed){
    await saveAttendance(state.todayKey, state.attendanceToday);
    renderTodayList();
  }
}
function showToast(text){
  const el = document.getElementById('checkinToast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(()=> el.classList.remove('show'), 2200);
}
function renderTodayList(){
  const list = document.getElementById('todayList');
  const sorted = [...state.attendanceToday].sort((a,b)=> new Date(b.time)-new Date(a.time));
  document.getElementById('todayCount').textContent = state.attendanceToday.length + ' checked in';
  if(sorted.length===0){
    list.innerHTML = '<div class="empty-note">No one has checked in yet today.</div>';
    return;
  }
  list.innerHTML = sorted.map(r=>{
    const m = state.members.find(mm=>mm.id===r.id);
    const thumb = m ? m.thumbnail : '';
    return `<li>${thumb?`<img src="${thumb}"/>`:''}<span class="name">${escapeHtml(r.name)}<small class="tag">${escapeHtml(r.ageGroup||r.group||'')}</small></span><span class="time">${escapeHtml(r.service||'')} · ${fmtTime(r.time)}</span><button type="button" class="ghost" data-remove-id="${escapeHtml(String(r.id))}" data-remove-service="${escapeHtml(r.service||'')}" aria-label="Remove check-in for ${escapeHtml(r.name)}">Remove</button></li>`;
  }).join('');
}

// ---------- Enroll ----------
document.getElementById('captureBtn').addEventListener('click', async ()=>{
  const video = document.getElementById('enrollVideo');
  const msgEl = document.getElementById('enrollMsg');
  msgEl.innerHTML = '<div class="msg">Detecting face…</div>';
  if(!state.modelsLoaded){
    msgEl.innerHTML = '<div class="msg err">Recognition models are still loading. Wait a moment and try again.</div>';
    return;
  }
  let detection;
  try{
    detection = await faceapi.detectSingleFace(video, DETECT_OPTS()).withFaceLandmarks().withFaceDescriptor();
  }catch(e){ detection = null; }
  if(!detection){
    msgEl.innerHTML = '<div class="msg err">No face detected. Center your face in the frame and try again.</div>';
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const box = detection.detection.box;
  ctx.drawImage(video, box.x, box.y, box.width, box.height, 0, 0, 64, 64);
  const thumbnail = canvas.toDataURL('image/jpeg', 0.5);

  state.pendingCapture = {
    descriptor: Array.from(detection.descriptor).map(x=>Math.round(x*10000)/10000),
    thumbnail,
  };
  document.getElementById('previewThumb').src = thumbnail;
  document.getElementById('previewThumb').style.display = 'block';
  document.getElementById('captureBtn').style.display = 'none';
  document.getElementById('uploadPhotoBtn').style.display = 'none';
  document.getElementById('retakeBtn').style.display = 'inline-block';
  document.getElementById('saveMemberBtn').disabled = false;
  msgEl.innerHTML = '<div class="msg ok">Face captured. Enter a name and save.</div>';
});

document.getElementById('retakeBtn').addEventListener('click', ()=>{
  state.pendingCapture = null;
  document.getElementById('previewThumb').style.display = 'none';
  document.getElementById('captureBtn').style.display = 'inline-block';
  document.getElementById('uploadPhotoBtn').style.display = 'inline-block';
  document.getElementById('retakeBtn').style.display = 'none';
  document.getElementById('enrollMsg').innerHTML = '';
});

document.getElementById('saveMemberBtn').addEventListener('click', async ()=>{
  const name = document.getElementById('nameInput').value.trim();
  const contact = document.getElementById('contactInput').value.trim();
  const address = document.getElementById('addressInput').value.trim();
  const invitedBy = document.getElementById('invitedByInput').value.trim();
  const ageGroup = document.getElementById('ageGroupInput').value;
  const regular = document.querySelector('input[name="regular"]:checked')?.value || 'Yes';
  const group = ageGroup;
  const msgEl = document.getElementById('enrollMsg');
  if(!name){
    msgEl.innerHTML = '<div class="msg err">Enter a name before saving.</div>';
    return;
  }
  const capture = state.pendingCapture; // optional: null when registering without a face
  const btn = document.getElementById('saveMemberBtn');
  btn.disabled = true;

  // If this name matches someone already in the roster, attach the face to
  // that existing person instead of creating a duplicate entry.
  const existing = state.members.find(m=>normalizedName(m.name)===normalizedName(name));
  let member, wasNew, previous;
  if(existing){
    if(!capture){
      msgEl.innerHTML = `<div class="msg err">${escapeHtml(existing.name)} is already registered. Use Edit in the Directory to change their details or add a face.</div>`;
      btn.disabled = false;
      return;
    }
    if(existing.descriptor){
      msgEl.innerHTML = `<div class="msg err">${escapeHtml(existing.name)} already has a face enrolled. Use Members to remove it first if you need to re-enroll.</div>`;
      btn.disabled = false;
      return;
    }
    previous = {...existing};
    member = existing;
    member.contact = contact || member.contact;
    member.address = address || member.address;
    member.invitedBy = invitedBy || member.invitedBy;
    member.ageGroup = ageGroup; member.group = group; member.regular = regular;
    member.descriptor = capture.descriptor;
    member.thumbnail = capture.thumbnail;
    member.enrolledAt = new Date().toISOString();
    wasNew = false;
  } else {
    member = {
      id: (crypto.randomUUID ? crypto.randomUUID() : 'm-'+Date.now()+'-'+Math.random().toString(36).slice(2)),
      name, group, contact, address, invitedBy, ageGroup, regular, fromRoster: false,
      descriptor: capture ? capture.descriptor : null,
      thumbnail: capture ? capture.thumbnail : '',
      enrolledAt: capture ? new Date().toISOString() : null,
      registeredAt: new Date().toISOString(),
    };
    state.members.push(member);
    wasNew = true;
  }
  const ok = await saveMembers();
  if(!ok){
    if(wasNew) state.members.pop(); else Object.assign(member, previous);
    msgEl.innerHTML = '<div class="msg err">Could not save — try again in a moment.</div>';
    btn.disabled = false;
    return;
  }
  rebuildMatcher();
  msgEl.innerHTML = `<div class="msg ok">${escapeHtml(member.name)} ${capture ? 'enrolled.' : 'registered without a face. Add their face later from Edit in the Directory.'}</div>`;
  document.getElementById('nameInput').value = '';
  document.getElementById('contactInput').value = '';
  document.getElementById('addressInput').value = '';
  document.getElementById('invitedByInput').value = '';
  document.getElementById('ageGroupInput').value = 'Kids';
  document.querySelector('input[name="regular"][value="Yes"]').checked = true;
  document.getElementById('previewThumb').style.display = 'none';
  document.getElementById('captureBtn').style.display = 'inline-block';
  document.getElementById('uploadPhotoBtn').style.display = 'inline-block';
  document.getElementById('retakeBtn').style.display = 'none';
  document.getElementById('saveMemberBtn').disabled = false;
  state.pendingCapture = null;
});

// ---- Register a new member from an uploaded photo (no camera needed) ----
// Crops a square thumbnail around the detected face, with some margin, so
// full-body or group-ish photos still give a recognisable avatar.
function makeFaceThumbnail(img, box){
  const size = 160;
  const pad = 0.35;
  const side = Math.max(box.width, box.height) * (1 + pad*2);
  const cx = box.x + box.width/2, cy = box.y + box.height/2;
  let sx = cx - side/2, sy = cy - side/2, sw = side, sh = side;
  // keep the crop inside the image
  sx = Math.max(0, Math.min(sx, img.naturalWidth - sw));
  sy = Math.max(0, Math.min(sy, img.naturalHeight - sh));
  sw = Math.min(sw, img.naturalWidth); sh = Math.min(sh, img.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  canvas.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, size, size);
  return canvas.toDataURL('image/jpeg', 0.72);
}

document.getElementById('uploadPhotoBtn').addEventListener('click', ()=>{
  const msgEl = document.getElementById('enrollMsg');
  if(!state.modelsLoaded){
    msgEl.innerHTML = '<div class="msg err">Recognition models are still loading. Wait a moment and try again.</div>';
    return;
  }
  document.getElementById('enrollPhotoInput').click();
});

document.getElementById('enrollPhotoInput').addEventListener('change', async e=>{
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if(!file) return;
  const msgEl = document.getElementById('enrollMsg');

  if(file.type && !file.type.startsWith('image/')){
    msgEl.innerHTML = '<div class="msg err">That file is not an image. Choose a JPG or PNG photo.</div>';
    return;
  }
  msgEl.innerHTML = '<div class="msg">Reading photo…</div>';

  let img;
  try{ img = await loadImageFromFile(file); }
  catch(err){ msgEl.innerHTML = '<div class="msg err">'+escapeHtml(err.message||'The image could not be opened.')+'</div>'; return; }

  if(img.naturalWidth < 100 || img.naturalHeight < 100){
    msgEl.innerHTML = '<div class="msg err">Image is too small. Use a larger photo.</div>';
    return;
  }

  msgEl.innerHTML = '<div class="msg">Detecting face…</div>';
  let detection;
  try{
    detection = await faceapi.detectSingleFace(img, DETECT_OPTS()).withFaceLandmarks().withFaceDescriptor();
  }catch(err){
    msgEl.innerHTML = '<div class="msg err">Face detection failed: '+escapeHtml(err.message||'unknown error')+'</div>';
    return;
  }
  if(!detection){
    msgEl.innerHTML = '<div class="msg err">No face detected. Use a clear, front-facing photo with one visible face.</div>';
    return;
  }

  const thumbnail = makeFaceThumbnail(img, detection.detection.box);
  state.pendingCapture = {
    descriptor: Array.from(detection.descriptor).map(x=>Math.round(x*10000)/10000),
    thumbnail,
  };
  const prev = document.getElementById('previewThumb');
  prev.src = thumbnail;
  prev.style.display = 'block';
  document.getElementById('captureBtn').style.display = 'none';
  document.getElementById('uploadPhotoBtn').style.display = 'none';
  document.getElementById('retakeBtn').style.display = 'inline-block';
  document.getElementById('saveMemberBtn').disabled = false;
  msgEl.innerHTML = '<div class="msg ok">Face read from photo. Fill in the details and save.</div>';
});


// ---------- Bulk Enrollment ----------
const bulkInput = document.getElementById('bulkPhotoInput');
const bulkDropZone = document.getElementById('bulkDropZone');
const bulkChooseBtn = document.getElementById('chooseBulkPhotosBtn');
const bulkStartBtn = document.getElementById('startBulkBtn');
const bulkClearBtn = document.getElementById('clearBulkBtn');
const bulkFileCount = document.getElementById('bulkFileCount');
const bulkResultsWrap = document.getElementById('bulkResultsWrap');
const bulkResultsBody = document.getElementById('bulkResultsBody');

bulkChooseBtn.addEventListener('click', ()=> bulkInput.click());
bulkInput.addEventListener('change', ()=> {
  setBulkFiles(Array.from(bulkInput.files || []));
  bulkInput.value = '';
});

['dragenter','dragover'].forEach(ev=>{
  bulkDropZone.addEventListener(ev, e=>{
    e.preventDefault();
    bulkDropZone.classList.add('dragover');
  });
});
['dragleave','drop'].forEach(ev=>{
  bulkDropZone.addEventListener(ev, e=>{
    e.preventDefault();
    bulkDropZone.classList.remove('dragover');
  });
});
bulkDropZone.addEventListener('drop', e=>{
  setBulkFiles(Array.from(e.dataTransfer.files || []).filter(f=>f.type.startsWith('image/')));
});

bulkClearBtn.addEventListener('click', ()=>{
  if(state.bulkRunning) return;
  state.bulkFiles = [];
  bulkResultsBody.innerHTML = '';
  bulkResultsWrap.style.display = 'none';
  document.getElementById('bulkMsg').innerHTML = '';
  updateBulkControls();
});

bulkStartBtn.addEventListener('click', runBulkEnrollment);

function setBulkFiles(files){
  if(state.bulkRunning) return;
  const images = files.filter(f=>f && f.type && f.type.startsWith('image/'));
  state.bulkFiles = images;
  bulkResultsBody.innerHTML = '';
  bulkResultsWrap.style.display = 'none';
  document.getElementById('bulkMsg').innerHTML = '';
  updateBulkControls();
}

function updateBulkControls(){
  const n = state.bulkFiles.length;
  bulkFileCount.textContent = n ? `${n} photo${n===1?'':'s'} selected.` : 'No photos selected.';
  bulkStartBtn.disabled = state.bulkRunning || !n || !state.modelsLoaded;
  bulkChooseBtn.disabled = state.bulkRunning;
  bulkClearBtn.disabled = state.bulkRunning || !n;
  if(!state.modelsLoaded && n) {
    document.getElementById('bulkMsg').innerHTML =
      '<div class="msg err">Recognition models are not ready yet. Wait until the Check-In status says “Recognition ready”.</div>';
  }
}

function bulkMemberName(fileName){
  // Remove the extension and common camera suffixes.
  let name = fileName.replace(/\.[^.]+$/, '');
  name = name.replace(/[_]+/g, ' ').replace(/\s+/g,' ').trim();
  // Do not alter capitalization supplied by the file name.
  return name;
}

function normalizedName(name){
  return String(name).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
}

function makeBulkThumbnail(img){
  const size = 180;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');

  const scale = Math.max(size / img.naturalWidth, size / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  const x = (size-w)/2, y = (size-h)/2;
  ctx.drawImage(img, x, y, w, h);

  return canvas.toDataURL('image/jpeg', 0.72);
}

function makeBulkId(){
  return (crypto.randomUUID ? crypto.randomUUID() :
    'm-'+Date.now()+'-'+Math.random().toString(36).slice(2));
}

function addBulkResult(file, name, status, details, thumb=''){
  const tr = document.createElement('tr');
  const cls = (status === 'Enrolled' || status === 'Matched') ? 'status-ok' : (status === 'Skipped' ? 'status-warn' : 'status-err');
  tr.innerHTML = `
    <td>${thumb ? `<img class="thumb" src="${thumb}">` : ''}</td>
    <td>${escapeHtml(file.name)}</td>
    <td>${escapeHtml(name)}</td>
    <td class="${cls}">${escapeHtml(status)}</td>
    <td>${escapeHtml(details)}</td>`;
  bulkResultsBody.appendChild(tr);
  bulkResultsWrap.style.display = 'block';
}

function loadImageFromFile(file){
  return new Promise((resolve,reject)=>{
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = ()=>{ URL.revokeObjectURL(url); resolve(img); };
    img.onerror = ()=>{ URL.revokeObjectURL(url); reject(new Error('The image could not be opened.')); };
    img.src = url;
  });
}

async function processBulkPhoto(file, ageGroup, regular, invitedBy){
  const name = bulkMemberName(file.name);
  if(!name) return {status:'Error', details:'Could not get a name from the filename.'};

  const existing = state.members.find(m=>normalizedName(m.name) === normalizedName(name));
  if(existing && existing.descriptor) return {status:'Skipped', details:'Already has a face enrolled.'};

  let img;
  try {
    img = await loadImageFromFile(file);
  } catch(e) {
    return {status:'Error', details:e.message};
  }

  if(img.naturalWidth < 100 || img.naturalHeight < 100) {
    return {status:'Error', details:'Image is too small. Use a larger photo.'};
  }

  let detection;
  try {
    detection = await faceapi.detectSingleFace(img, DETECT_OPTS())
      .withFaceLandmarks()
      .withFaceDescriptor();
  } catch(e) {
    return {status:'Error', details:'Face detection failed: '+(e.message || 'unknown error')};
  }

  if(!detection) {
    return {status:'Error', details:'No face detected. Use a clear photo with one visible face.'};
  }

  const thumbnail = makeBulkThumbnail(img);
  const descriptor = Array.from(detection.descriptor).map(x=>Math.round(x*10000)/10000);
  let member, wasNew, previous;
  if(existing){
    previous = {...existing};
    member = existing;
    member.descriptor = descriptor;
    member.thumbnail = thumbnail;
    member.enrolledAt = new Date().toISOString();
    member.invitedBy = member.invitedBy || invitedBy;
    wasNew = false;
  } else {
    member = {
      id: makeBulkId(),
      name,
      group: ageGroup,
      ageGroup,
      contact: '',
      address: '',
      invitedBy,
      regular,
      fromRoster: false,
      descriptor,
      thumbnail,
      enrolledAt: new Date().toISOString(),
    };
    state.members.push(member);
    wasNew = true;
  }

  const saved = await saveMembers();
  if(!saved){
    if(wasNew) state.members.pop(); else Object.assign(member, previous);
    return {status:'Error', details:'Could not save. Try again in a moment.'};
  }

  return {status: wasNew ? 'Enrolled' : 'Matched', details: wasNew ? 'New person enrolled.' : 'Face attached to existing roster member.', thumb:thumbnail};
}

async function runBulkEnrollment(){
  if(state.bulkRunning || !state.bulkFiles.length) return;
  if(!state.modelsLoaded){
    document.getElementById('bulkMsg').innerHTML = '<div class="msg err">Recognition models are not ready.</div>';
    return;
  }

  state.bulkRunning = true;
  bulkResultsBody.innerHTML = '';
  bulkResultsWrap.style.display = 'block';
  document.getElementById('bulkMsg').innerHTML =
    '<div class="msg">Bulk enrollment is running. Please do not close or refresh this page.</div>';
  document.getElementById('bulkProgressWrap').style.display = 'block';

  const files = [...state.bulkFiles];
  const ageGroup = document.getElementById('bulkAgeGroup').value;
  const regular = document.getElementById('bulkRegular').value;
  const invitedBy = document.getElementById('bulkInvitedBy').value.trim();

  let enrolled=0, skipped=0, errors=0;

  try {
    for(let i=0; i<files.length; i++){
      const file = files[i];
      document.getElementById('bulkProgressText').textContent =
        `Processing ${i+1} of ${files.length}: ${file.name}`;

      const result = await processBulkPhoto(file, ageGroup, regular, invitedBy);
      if(result.status === 'Enrolled' || result.status === 'Matched') enrolled++;
      else if(result.status === 'Skipped') skipped++;
      else errors++;

      addBulkResult(file, bulkMemberName(file.name), result.status, result.details, result.thumb || '');

      const pct = Math.round(((i+1)/files.length)*100);
      document.getElementById('bulkProgressBar').style.width = pct + '%';

      // Rebuild the matcher periodically so the app is usable immediately,
      // without rebuilding it after every single photo.
      if((result.status === 'Enrolled' || result.status === 'Matched') && (enrolled % 10 === 0 || i === files.length-1)){
        rebuildMatcher();
      }
    }

    rebuildMatcher();
    renderMembers();

    document.getElementById('bulkProgressText').textContent =
      `Finished: ${enrolled} enrolled, ${skipped} skipped, ${errors} failed.`;

    document.getElementById('bulkMsg').innerHTML =
      `<div class="msg ok">Bulk enrollment complete. ${enrolled} member${enrolled===1?'':'s'} enrolled.</div>`;

    state.bulkFiles = [];
    updateBulkControls();
  } catch(e) {
    console.error('Bulk enrollment error:', e);
    document.getElementById('bulkMsg').innerHTML =
      '<div class="msg err">Bulk enrollment stopped unexpectedly: '+escapeHtml(e.message || String(e))+'</div>';
  } finally {
    state.bulkRunning = false;
    bulkStartBtn.disabled = true;
    bulkChooseBtn.disabled = false;
    bulkClearBtn.disabled = false;
    updateBulkControls();
  }
}

// ---------- Members ----------
document.getElementById('memberSearch').addEventListener('input', ()=>{ state.memberPage = 1; renderMembers(); });
document.getElementById('memberFaceFilter')?.addEventListener('change', ()=>{ state.memberPage = 1; renderMembers(); });

document.querySelectorAll('table th.sortable').forEach(th=>{
  th.addEventListener('click', ()=>{
    const key = th.dataset.sort;
    if(state.memberSort.key === key){
      state.memberSort.dir = state.memberSort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      state.memberSort = { key, dir: 'asc' };
    }
    state.memberPage = 1;
    renderMembers();
  });
});

document.getElementById('membersPrevBtn').addEventListener('click', ()=>{
  if(state.memberPage > 1){ state.memberPage--; renderMembers(); }
});
document.getElementById('membersNextBtn').addEventListener('click', ()=>{
  state.memberPage++; renderMembers();
});

function memberSortValue(m, key){
  if(key === 'ageGroup') return String(m.ageGroup || m.group || '').toLowerCase();
  if(key === 'regular') return String(m.regular || 'Yes').toLowerCase();
  return String(m.name || '').toLowerCase();
}

// Headcount by age group across the whole roster (ignores search/filter/page).
function renderMembersSummary(){
  const el = document.getElementById('membersSummary');
  if(!el) return;
  const groups = ['Kids','Youth','Yamo','Men','Ladies'];
  const counts = Object.fromEntries(groups.map(g=>[g,0]));
  let other = 0;
  state.members.forEach(m=>{
    const g = m.ageGroup || m.group || '';
    if(g in counts) counts[g]++; else other++;
  });
  const card = (label, n, cls='') => `<div class="sum-card ${cls}"><b>${n}</b><span>${escapeHtml(label)}</span></div>`;
  el.innerHTML = groups.map(g=>card(g, counts[g])).join('')
    + (other ? card('Other', other) : '')
    + card('Total', state.members.length, 'total');
}

function renderMembers(){
  const q = document.getElementById('memberSearch').value.trim().toLowerCase();
  const faceFilter = document.getElementById('memberFaceFilter')?.value || 'all';
  const tbody = document.getElementById('membersTbody');
  let filtered = state.members.filter(m=> (m.name||'').toLowerCase().includes(q));
  if(faceFilter==='enrolled') filtered = filtered.filter(m=>m.descriptor);
  if(faceFilter==='not') filtered = filtered.filter(m=>!m.descriptor);

  const { key: sortKey, dir: sortDir } = state.memberSort;
  filtered = filtered.slice().sort((a,b)=>{
    const cmp = memberSortValue(a, sortKey).localeCompare(memberSortValue(b, sortKey));
    return sortDir === 'desc' ? -cmp : cmp;
  });

  document.querySelectorAll('table th.sortable').forEach(th=>{
    const arrow = th.querySelector('.sort-arrow');
    if(th.dataset.sort === sortKey){
      arrow.textContent = sortDir === 'asc' ? '\u25B2' : '\u25BC';
    } else {
      arrow.textContent = '';
    }
  });

  const totalCount = filtered.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / MEMBERS_PAGE_SIZE));
  if(state.memberPage > totalPages) state.memberPage = totalPages;
  if(state.memberPage < 1) state.memberPage = 1;
  const startIdx = (state.memberPage - 1) * MEMBERS_PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + MEMBERS_PAGE_SIZE);

  const paginationEl = document.getElementById('membersPagination');
  if(totalCount > 0){
    paginationEl.style.display = 'flex';
    const endIdx = Math.min(startIdx + MEMBERS_PAGE_SIZE, totalCount);
    document.getElementById('membersPageInfo').textContent =
      `Showing ${startIdx+1}\u2013${endIdx} of ${totalCount}`;
    document.getElementById('membersPrevBtn').disabled = state.memberPage <= 1;
    document.getElementById('membersNextBtn').disabled = state.memberPage >= totalPages;
  } else {
    paginationEl.style.display = 'none';
  }

  document.getElementById('membersEmpty').style.display = state.members.length ? 'none':'block';
  renderMembersSummary();
  tbody.innerHTML = pageItems.map(m=>`
    <tr>
      <td>${m.thumbnail ? `<img src="${m.thumbnail}" alt=""/>` : `<span class="fu-face-no" style="font-size:11px;">No face</span>`}</td>
      <td>${escapeHtml(m.name||'')}</td>
      <td>${escapeHtml(m.contact||'')}</td>
      <td>${escapeHtml(m.ageGroup||m.group||'')}</td>
      <td>${escapeHtml(m.regular||'Yes')}</td>
      <td>${escapeHtml(m.invitedBy||'')}</td>
      <td>${m.enrolledAt ? new Date(m.enrolledAt).toLocaleDateString() : ''}</td>
      <td><button class="edit-btn" data-id="${m.id}">Edit</button>${m.descriptor ? `<button class="del-btn" data-unface="${m.id}">Remove face</button>` : ''}<button class="del-btn" data-id="${m.id}">Delete</button></td>
    </tr>
  `).join('');

  tbody.querySelectorAll('.edit-btn').forEach(b=>{
    b.addEventListener('click', ()=> openEditMember(b.dataset.id));
  });
  tbody.querySelectorAll('[data-unface]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      const member = state.members.find(m=>m.id===b.dataset.unface);
      if(!member) return;
      if(!confirm(`Remove the enrolled face for ${member.name}? Their profile and follow-up history stay — only the face match is cleared.`)) return;
      member.descriptor = null; member.thumbnail = ''; member.enrolledAt = null;
      await saveMembers();
      rebuildMatcher();
      renderMembers();
    });
  });
  tbody.querySelectorAll('.del-btn[data-id]').forEach(b=>{
    b.addEventListener('click', async ()=>{
      const member = state.members.find(m=>m.id===b.dataset.id);
      if(!member) return;
      if(!confirm(`Delete ${member.name}? This cannot be undone.\n\nThis removes their profile, enrolled face, and follow-up history, but existing attendance records will remain.`)) return;
      state.members = state.members.filter(m=>m.id!==b.dataset.id);
      delete state.contacts[b.dataset.id];
      await saveMembers();
      await saveFollowup();
      rebuildMatcher();
      renderMembers();
    });
  });
}

// ---------- Edit Member ----------
const editMemberModal = document.getElementById('editMemberModal');
let editingMemberId = null;

// Pending face change for the member currently open in the modal.
//   null                        -> no change
//   {descriptor, thumbnail}     -> enroll / replace this face
//   {remove:true}               -> clear the enrolled face
let editPendingFace = null;
let editStream = null;

function stopEditCamera(){
  if(editStream){
    editStream.getTracks().forEach(t=>t.stop());
    editStream = null;
  }
  const v = document.getElementById('editVideo');
  if(v) v.srcObject = null;
  document.getElementById('editCamWrap').style.display = 'none';
}

// Reflects the member's saved face plus any unsaved pending change.
function refreshEditFaceUI(){
  const member = state.members.find(m=>m.id===editingMemberId);
  if(!member) return;
  const photo = document.getElementById('editMemberPhoto');
  const status = document.getElementById('editFaceStatus');
  const removeBtn = document.getElementById('editRemoveFaceBtn');
  const cameraBtn = document.getElementById('editUseCameraBtn');
  const uploadBtn = document.getElementById('editUploadPhotoBtn');

  let thumb = member.thumbnail || '';
  let hasFace = !!member.descriptor;

  if(editPendingFace && editPendingFace.remove){
    thumb = ''; hasFace = false;
  } else if(editPendingFace){
    thumb = editPendingFace.thumbnail; hasFace = true;
  }

  photo.src = thumb;
  photo.style.display = thumb ? '' : 'none';
  removeBtn.style.display = hasFace ? 'inline-block' : 'none';

  const verb = hasFace ? 'Replace face' : 'Enroll face';
  cameraBtn.textContent = verb + ' — camera';
  uploadBtn.textContent = verb + ' — photo';

  if(editPendingFace && editPendingFace.remove){
    status.textContent = 'Face will be removed when you save.';
  } else if(editPendingFace){
    status.textContent = 'New face captured — save to apply it.';
  } else if(hasFace){
    status.textContent = 'Face enrolled' + (member.enrolledAt ? ' on ' + new Date(member.enrolledAt).toLocaleDateString() : '') + '.';
  } else {
    status.textContent = 'No face enrolled yet for this member.';
  }
}

function openEditMember(id){
  const member = state.members.find(m=>m.id===id);
  if(!member) return;
  editingMemberId = id;
  editPendingFace = null;
  document.getElementById('editNameInput').value = member.name || '';
  document.getElementById('editContactInput').value = member.contact || '';
  document.getElementById('editAddressInput').value = member.address || '';
  document.getElementById('editInvitedByInput').value = member.invitedBy || '';
  document.getElementById('editAgeGroupInput').value = member.ageGroup || member.group || 'Kids';
  document.getElementById('editRegularInput').value = member.regular || 'Yes';
  document.getElementById('editMemberMsg').innerHTML = '';
  document.getElementById('editFaceMsg').innerHTML = '';
  stopEditCamera();
  refreshEditFaceUI();
  editMemberModal.classList.add('open');
  editMemberModal.setAttribute('aria-hidden','false');
  document.getElementById('editNameInput').focus();
}

function closeEditMember(){
  editingMemberId = null;
  editPendingFace = null;
  stopEditCamera();
  editMemberModal.classList.remove('open');
  editMemberModal.setAttribute('aria-hidden','true');
}

// ----- Face enrollment from inside the edit modal -----
document.getElementById('editUseCameraBtn').addEventListener('click', async ()=>{
  const msg = document.getElementById('editFaceMsg');
  if(!state.modelsLoaded){
    msg.innerHTML = '<div class="msg err">Recognition models are still loading. Wait a moment and try again.</div>';
    return;
  }
  if(!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia){
    msg.innerHTML = '<div class="msg err">Camera needs HTTPS or localhost. Use Upload photo instead.</div>';
    return;
  }
  document.getElementById('editCamWrap').style.display = 'block';
  msg.innerHTML = '';
  if(editStream) return;
  try{
    editStream = await navigator.mediaDevices.getUserMedia({video:{width:480,height:480}, audio:false});
    const v = document.getElementById('editVideo');
    v.srcObject = editStream;
    await v.play().catch(()=>{});
  }catch(e){
    console.error('Edit camera error:', e);
    msg.innerHTML = '<div class="msg err">Camera access denied — allow camera permission, or use Upload photo.</div>';
    document.getElementById('editCamWrap').style.display = 'none';
  }
});

document.getElementById('editCancelCamBtn').addEventListener('click', ()=>{
  stopEditCamera();
  document.getElementById('editFaceMsg').innerHTML = '';
});

document.getElementById('editCaptureBtn').addEventListener('click', async ()=>{
  const video = document.getElementById('editVideo');
  const msg = document.getElementById('editFaceMsg');
  msg.innerHTML = '<div class="msg">Detecting face…</div>';
  let detection;
  try{
    detection = await faceapi.detectSingleFace(video, DETECT_OPTS()).withFaceLandmarks().withFaceDescriptor();
  }catch(e){ detection = null; }
  if(!detection){
    msg.innerHTML = '<div class="msg err">No face detected. Center the face in the frame and try again.</div>';
    return;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 64; canvas.height = 64;
  const box = detection.detection.box;
  canvas.getContext('2d').drawImage(video, box.x, box.y, box.width, box.height, 0, 0, 64, 64);

  editPendingFace = {
    descriptor: Array.from(detection.descriptor).map(x=>Math.round(x*10000)/10000),
    thumbnail: canvas.toDataURL('image/jpeg', 0.5),
  };
  stopEditCamera();
  refreshEditFaceUI();
  msg.innerHTML = '<div class="msg ok">Face captured. Click Save Changes to apply it.</div>';
});

document.getElementById('editUploadPhotoBtn').addEventListener('click', ()=>{
  if(!state.modelsLoaded){
    document.getElementById('editFaceMsg').innerHTML = '<div class="msg err">Recognition models are still loading. Wait a moment and try again.</div>';
    return;
  }
  document.getElementById('editPhotoInput').click();
});

document.getElementById('editPhotoInput').addEventListener('change', async e=>{
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if(!file) return;
  const msg = document.getElementById('editFaceMsg');
  msg.innerHTML = '<div class="msg">Reading photo…</div>';

  let img;
  try{ img = await loadImageFromFile(file); }
  catch(err){ msg.innerHTML = '<div class="msg err">'+escapeHtml(err.message||'Could not read that image.')+'</div>'; return; }

  if(img.naturalWidth < 100 || img.naturalHeight < 100){
    msg.innerHTML = '<div class="msg err">Image is too small. Use a larger photo.</div>';
    return;
  }

  let detection;
  try{
    detection = await faceapi.detectSingleFace(img, DETECT_OPTS()).withFaceLandmarks().withFaceDescriptor();
  }catch(err){
    msg.innerHTML = '<div class="msg err">Face detection failed: '+escapeHtml(err.message||'unknown error')+'</div>';
    return;
  }
  if(!detection){
    msg.innerHTML = '<div class="msg err">No face detected. Use a clear, front-facing photo with one visible face.</div>';
    return;
  }

  editPendingFace = {
    descriptor: Array.from(detection.descriptor).map(x=>Math.round(x*10000)/10000),
    thumbnail: makeBulkThumbnail(img),
  };
  stopEditCamera();
  refreshEditFaceUI();
  msg.innerHTML = '<div class="msg ok">Face read from photo. Click Save Changes to apply it.</div>';
});

document.getElementById('editRemoveFaceBtn').addEventListener('click', ()=>{
  editPendingFace = { remove: true };
  stopEditCamera();
  refreshEditFaceUI();
  document.getElementById('editFaceMsg').innerHTML = '<div class="msg">Face marked for removal. Click Save Changes to apply, or Cancel to keep it.</div>';
});

document.getElementById('cancelEditMemberBtn').addEventListener('click', closeEditMember);
editMemberModal.addEventListener('click', e=>{
  if(e.target === editMemberModal) closeEditMember();
});
document.addEventListener('keydown', e=>{
  if(e.key === 'Escape' && editMemberModal.classList.contains('open')) closeEditMember();
});

document.getElementById('saveEditMemberBtn').addEventListener('click', async ()=>{
  if(!editingMemberId) return;
  const member = state.members.find(m=>m.id===editingMemberId);
  if(!member) return;
  const name = document.getElementById('editNameInput').value.trim();
  if(!name){
    document.getElementById('editMemberMsg').innerHTML = '<div class="msg err">Enter a name before saving.</div>';
    return;
  }
  const duplicate = state.members.some(m=>m.id!==member.id && normalizedName(m.name)===normalizedName(name));
  if(duplicate){
    document.getElementById('editMemberMsg').innerHTML = '<div class="msg err">A member with this name already exists.</div>';
    return;
  }

  const old = {...member};
  member.name = name;
  member.contact = document.getElementById('editContactInput').value.trim();
  member.address = document.getElementById('editAddressInput').value.trim();
  member.invitedBy = document.getElementById('editInvitedByInput').value.trim();
  member.ageGroup = document.getElementById('editAgeGroupInput').value;
  member.group = member.ageGroup;
  member.regular = document.getElementById('editRegularInput').value;
  member.updatedAt = new Date().toISOString();

  if(editPendingFace && editPendingFace.remove){
    member.descriptor = null;
    member.thumbnail = '';
    member.enrolledAt = null;
  } else if(editPendingFace){
    member.descriptor = editPendingFace.descriptor;
    member.thumbnail = editPendingFace.thumbnail;
    member.enrolledAt = new Date().toISOString();
  }

  const saveBtn = document.getElementById('saveEditMemberBtn');
  saveBtn.disabled = true;
  const ok = await saveMembers();
  saveBtn.disabled = false;
  if(!ok){
    Object.assign(member, old);
    document.getElementById('editMemberMsg').innerHTML = '<div class="msg err">Could not save — storage limit may be reached.</div>';
    return;
  }

  rebuildMatcher();
  renderMembers();
  closeEditMember();
  showToast(`${escapeHtml(name)} updated`);
});


// ---------- Reports ----------
document.getElementById('reportDate').addEventListener('change', e=> loadReportForDate(e.target.value));
document.getElementById('exportCsvBtn').addEventListener('click', exportCsv);
let currentReportRecords = [];
async function loadReportForDate(dKey){
  if(!dKey) return;
  currentReportRecords = await loadAttendance(dKey);
  const tbody = document.getElementById('reportTbody');
  const emptyEl = document.getElementById('reportEmpty');
  const reportServices = [...new Set(currentReportRecords.map(r=>r.service).filter(Boolean))];
  document.getElementById('reportStat').textContent = currentReportRecords.length + ' checked in on ' + new Date(dKey+'T00:00:00').toLocaleDateString(undefined,{weekday:'long', month:'long', day:'numeric', year:'numeric'}) + (reportServices.length ? ' · ' + reportServices.join(', ') : '');
  if(currentReportRecords.length===0){
    tbody.innerHTML='';
    emptyEl.style.display='block';
    emptyEl.textContent = 'No attendance recorded for this date.';
    return;
  }
  emptyEl.style.display='none';
  const sorted = [...currentReportRecords].sort((a,b)=> new Date(a.time)-new Date(b.time));
  tbody.innerHTML = sorted.map((r, idx)=>{
    const m = state.members.find(mm=>mm.id===r.id);
    const recordIndex = currentReportRecords.indexOf(r);
    return `<tr>
      <td>${m?`<img src="${m.thumbnail}"/>`:''}</td>
      <td>${escapeHtml(r.name)}</td>
      <td>${escapeHtml(r.contact || m?.contact || '')}</td>
      <td>${escapeHtml(r.address || m?.address || '')}</td>
      <td>${escapeHtml(r.invitedBy || m?.invitedBy || '')}</td>
      <td>${escapeHtml(r.ageGroup || m?.ageGroup || r.group || '')}</td>
      <td>${escapeHtml(r.regular || m?.regular || 'Yes')}</td>
      <td>${escapeHtml(r.service || '')}</td>
      <td>${fmtTime(r.time)}</td>
      <td><button class="del-btn attendance-delete-btn" data-index="${recordIndex}" style="padding:6px 10px;">Delete</button></td>
    </tr>`;
  }).join('');

  tbody.querySelectorAll('.attendance-delete-btn').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const index = Number(btn.dataset.index);
      const record = currentReportRecords[index];
      if(!record) return;

      const serviceText = record.service ? ` for ${record.service}` : '';
      const timeText = record.time ? ` at ${fmtTime(record.time)}` : '';
      if(!confirm(`Delete attendance for "${record.name}"${serviceText}${timeText}?\n\nOnly this attendance record will be deleted. The member profile and enrolled face will remain.`)) return;

      currentReportRecords.splice(index, 1);
      const dKey = document.getElementById('reportDate').value;
      await saveAttendance(dKey, currentReportRecords);

      // Keep today's check-in list in sync when deleting today's record.
      if(dKey === state.todayKey){
        state.attendanceToday = currentReportRecords;
        renderTodayList();
      }

      await loadReportForDate(dKey);
      showToast('Attendance deleted');
    });
  });
}
function exportCsv(){
  if(currentReportRecords.length===0){ showToast('No attendance to export for this date.'); return; }
  const dKey = document.getElementById('reportDate').value;
  let csv = 'Date Attended,Service,Full Name,Contact Number,Address,Invited By,Age Group,Regular,Time\n';
  currentReportRecords.forEach(r=>{
    csv += `"${(r.dateAttended||dKey).replace(/"/g,'""')}","${(r.service||'').replace(/"/g,'""')}","${(r.name||'').replace(/"/g,'""')}","${(r.contact||'').replace(/"/g,'""')}","${(r.address||'').replace(/"/g,'""')}","${(r.invitedBy||'').replace(/"/g,'""')}","${(r.ageGroup||r.group||'').replace(/"/g,'""')}","${(r.regular||'Yes').replace(/"/g,'""')}","${fmtTime(r.time)}"\n`;
  });
  downloadText(csv, 'attendance-'+dKey+'.csv', 'text/csv;charset=utf-8');
}

// ---------- Shared download helper ----------
// Several exports call this; it was never defined, so those buttons threw
// "downloadText is not defined" and did nothing.
function downloadText(text, filename, mime){
  const isCsv = /csv/i.test(mime || '') || /\.csv$/i.test(filename || '');
  // BOM so Excel opens accented/Filipino characters correctly.
  const body = isCsv && text.charCodeAt(0) !== 0xFEFF ? '\ufeff' + text : text;
  const blob = new Blob([body], {type: mime || 'text/plain;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>{ a.remove(); URL.revokeObjectURL(url); }, 1000);
}

// ---------- Member export ----------
function csvCell(value){
  return '"' + String(value ?? '').replace(/"/g,'""') + '"';
}
function exportMembersCsv(){
  if(state.members.length===0){
    showToast('No members to export.');
    return;
  }
  const headers = ['Full Name','Contact Number','Address','Invited By','Age Group','Regular','Enrolled Date'];
  let csv = headers.map(csvCell).join(',') + '\n';
  [...state.members].sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''))).forEach(m=>{
    const enrolled = m.enrolledAt ? new Date(m.enrolledAt).toLocaleString() : '';
    csv += [m.name||'',m.contact||'',m.address||'',m.invitedBy||'',m.ageGroup||m.group||'',m.regular||'Yes',enrolled].map(csvCell).join(',') + '\n';
  });
  downloadText(csv, 'members-' + dateKey(new Date()) + '.csv', 'text/csv;charset=utf-8');
}

// ---------- Attendance reset ----------
async function resetSelectedDate(){
  const dKey = document.getElementById('reportDate').value;
  if(!dKey) return;
  const pretty = new Date(dKey+'T00:00:00').toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'});
  if(!confirm('Reset all attendance for ' + pretty + '?\n\nThis removes attendance for this date only. Member profiles and face enrollments will NOT be deleted.')) return;

  await storageApi.remove('attendance:'+dKey);

  const indexRes = await storageApi.get('attendanceDates');
  let dates = [];
  try { dates = indexRes && indexRes.value ? JSON.parse(indexRes.value) : []; } catch(e) {}
  dates = dates.filter(x => x !== dKey);
  await storageApi.set('attendanceDates', JSON.stringify(dates));

  if(dKey === state.todayKey){
    state.attendanceToday = [];
    renderTodayList();
  }
  await loadReportForDate(dKey);
  showToast('Attendance reset for ' + pretty);
}

document.getElementById('resetDateBtn').addEventListener('click', resetSelectedDate);
document.getElementById('exportFollowupReportBtn').addEventListener('click', exportFollowupReportCsv);

function escapeHtml(s){
  return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

// ---------- Startup diagnostics ----------
window.addEventListener('error', (event)=>{
  console.error('Church Attendance error:', event.error || event.message);
});
window.addEventListener('unhandledrejection', (event)=>{
  console.error('Church Attendance promise error:', event.reason);
});
if(location.protocol === 'file:'){
  const n = document.getElementById('browserNotice');
  if(n){
    n.style.display='block';
    n.className='msg err';
    n.textContent='For reliable camera access, do not double-click this HTML file. Run Start Church Attendance.bat and open the localhost address in Chrome.';
  }
}

// ---------- Follow-up ----------
function memberById(id){ return state.members.find(m=>m.id===id); }
function todayISO(){ return dateKey(new Date()); }
const FU_MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function fuFmt(iso){ if(!iso) return ''; const [y,m,d]=iso.split('-'); return FU_MON[+m-1]+' '+(+d); }
function fuFmtFull(iso){ if(!iso) return ''; const [y,m,d]=iso.split('-'); return FU_MON[+m-1]+' '+(+d)+', '+y; }
function fuDaysBetween(a,b){ return Math.round((Date.parse(b)-Date.parse(a))/864e5); }
function fuAgo(iso){ const n=fuDaysBetween(iso, todayISO()); if(n<=0) return 'today'; if(n===1) return 'yesterday';
  if(n<14) return n+' days ago'; return Math.floor(n/7)+' weeks ago'; }
function fuWeekStart(iso){ const d=new Date(iso+'T00:00:00'); const off=(d.getDay()+6)%7; d.setDate(d.getDate()-off);
  return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }

function fuRec(id){ return state.contacts[id] || null; }
// Every face check-in writes an entry with method 'Check-in'. Those are
// attendance records, not follow-ups — nobody reached out to that person.
// Counting them as contacts made any regular attendee look like someone
// who had been followed up and then returned, so they all landed in
// "Came back" after simply scanning their face. Follow-up state is driven
// by fuContacts (real outreach only); fuEntries keeps everything for the
// person timeline, where attendance history is worth seeing.
function fuIsContact(e){ return !!e && e.method !== 'Check-in'; }
function fuEntries(id){ const r=fuRec(id); return r && r.entries ? r.entries.slice().sort((a,b)=>a.date<b.date?-1:1) : []; }
function fuContacts(id){ return fuEntries(id).filter(fuIsContact); }
function fuLastEntry(id){ const e=fuContacts(id); return e.length? e[e.length-1] : null; }
function fuNextDue(id){ const e=fuContacts(id).map(x=>x.next).filter(Boolean).sort(); return e.length? e[e.length-1]:null; }
function fuBucket(id){
  const r=fuRec(id), last=fuLastEntry(id);
  if(!last) return 'none';
  const att = r && r.lastAttended;
  if(att && att >= last.date) return 'back';
  return last.replied ? 'replied' : 'noreply';
}
function fuIsDue(id){
  const n=fuNextDue(id); if(!n) return false;
  if(n > todayISO()) return false;
  return fuBucket(id) !== 'back' || (fuRec(id).lastAttended < n);
}
function fuIntermittent(id){
  const e=fuContacts(id), r=fuRec(id);
  return e.length>=2 && r && r.lastAttended;
}
function fuActiveMembers(){ return state.members; }
function fuGroupOf(b){
  return fuActiveMembers().filter(m=>fuBucket(m.id)===b).sort((a,b2)=>{
    const x=fuLastEntry(a.id), y=fuLastEntry(b2.id);
    return (x&&y) ? (x.date<y.date?1:-1) : 0;
  });
}
function fuNeedsAttentionCount(){
  return fuActiveMembers().filter(m=>fuIsDue(m.id)).length
    + fuGroupOf('noreply').length + fuGroupOf('replied').length;
}

function fuCard(m, note){
  const b=fuBucket(m.id), last=fuLastEntry(m.id), r=fuRec(m.id);
  const pills = (fuIsDue(m.id)?'<span class="fu-pill fu-p-due">Due '+fuFmt(fuNextDue(m.id))+'</span>':'')
    + (fuIntermittent(m.id)?'<span class="fu-pill fu-p-int">On and off</span>':'');
  const sub=[m.ageGroup||m.group, m.role, m.area].filter(Boolean).join(' · ');
  const quote = last && last.replied && last.reply ? '<p class="fu-quote">'+escapeHtml(last.reply)+'</p>' : '';
  return '<article class="fu-card"><div class="top"><div>'
    + '<button class="fu-nm" data-fu-person="'+m.id+'">'+escapeHtml(m.name)+'</button>'+pills
    + '<div class="fu-meta">'+escapeHtml(sub||'No group listed')+'</div></div>'
    + '<div class="fu-when">'+escapeHtml(note|| (last? fuAgo(last.date):'never contacted'))+'</div></div>'
    + quote
    + '<div class="fu-acts">'
    + '<button class="ghost" data-fu-log="'+m.id+'" style="padding:7px 12px;font-size:12.5px;">Log a follow-up</button>'
    + (b!=='back' && last ? '<button class="ghost" data-fu-came="'+m.id+'" style="padding:7px 12px;font-size:12.5px;">Came to church</button>' : '')
    + '</div></article>';
}
function fuSection(title, hint, cls, list, emptyMsg){
  let h='<div class="fu-sec"><div class="fu-sec-h"><h3>'+title+'</h3><p>'+hint+'</p></div><div class="fu-rule '+cls+'"></div>';
  h += list.length ? list.join('') : '<div class="fu-empty">'+emptyMsg+'</div>';
  return h+'</div>';
}
function fuStat(key,n,label){
  return '<button class="fu-stat'+(state.fuFocus===key?' on':'')+'" data-fu-focus="'+key+'"><b>'+n+'</b><span>'+label+'</span></button>';
}

const FU_CHIPS=[['all','Everyone'],['todo','Needs follow-up'],['never','Not contacted yet'],
  ['Yamo','Yamo'],['Youth','Youth'],['Ladies','Ladies'],['Men','Men'],['Kids','Kids'],['unenrolled','No face on file']];

function fuPaginate(key, list){
  const size = state.fuPageSize || 25;
  const totalPages = Math.max(1, Math.ceil(list.length / size));
  let page = Number(state.fuPages[key] || 1);
  if(page > totalPages) page = totalPages;
  if(page < 1) page = 1;
  state.fuPages[key] = page;
  const start = (page-1)*size;
  return {items:list.slice(start,start+size),page,totalPages,total:list.length,start,end:Math.min(start+size,list.length)};
}
function fuPaginationHtml(key,p){
  if(p.total <= state.fuPageSize) return '';
  return '<div class="fu-pagination"><span>Showing '+(p.start+1)+'–'+p.end+' of '+p.total+'</span><div style="display:flex;gap:8px;">'
    +'<button type="button" class="ghost" data-fu-prev="'+key+'" '+(p.page<=1?'disabled':'')+'>&laquo; Back</button>'
    +'<button type="button" class="ghost" data-fu-next="'+key+'" '+(p.page>=p.totalPages?'disabled':'')+'>Next &raquo;</button></div></div>';
}
function fuStatusLabel(m){
  const b=fuBucket(m.id), last=fuLastEntry(m.id), r=fuRec(m.id);
  if(b==='back') return '<span class="fu-status back">Came back</span>';
  if(b==='replied') return '<span class="fu-status replied">Replied, not back</span>';
  if(b==='noreply') return '<span class="fu-status wait">Waiting on a reply</span>';
  if(fuIsDue(m.id)) return '<span class="fu-status due">Due</span>';
  return last ? '<span class="fu-status">Follow-up logged</span>' : '<span style="color:var(--ink-light)">Not contacted</span>';
}
function fuFollowupStatus(m){
  const b=fuBucket(m.id);
  if(b==='back') return 'back';
  if(b==='replied') return 'replied';
  if(b==='noreply') return 'noreply';
  if(fuIsDue(m.id)) return 'due';
  return 'other';
}
function fuFollowupList(){
  // Attendance alone must never place someone in the Follow-up tab.
  // A person appears here only when there is an actual follow-up/contact record.
  return fuActiveMembers().filter(m=>!!fuLastEntry(m.id)).sort((a,b)=>{
    const rank={back:3,replied:2,noreply:1,due:0,other:-1};
    const ra=rank[fuFollowupStatus(a)], rb=rank[fuFollowupStatus(b)];
    if(ra!==rb) return rb-ra;
    const xa=fuLastEntry(a.id), xb=fuLastEntry(b.id);
    return (xa&&xb) ? (xa.date<xb.date?1:-1) : 0;
  });
}
function fuSectionPaged(title,hint,cls,key,list,emptyMsg){
  const p=fuPaginate(key,list);
  let h='<div class="fu-sec"><div class="fu-sec-h"><h3>'+title+'</h3><p>'+hint+'</p></div><div class="fu-rule '+cls+'"></div>';
  if(!p.total) return h+'<div class="fu-empty">'+emptyMsg+'</div></div>';
  const pageIds=p.items.map(m=>String(m.id));
  const allPageSelected=pageIds.length>0 && pageIds.every(id=>state.fuSelected.has(id));
  h+='<div class="fu-table-wrap"><table class="fu-table"><thead><tr>'
    +'<th class="fu-check"><input type="checkbox" data-fu-select-page="all" '+(allPageSelected?'checked':'')+' aria-label="Select all on this page"></th>'
    +'<th>Name</th><th>Group</th><th>Responsibility</th><th>Last follow-up</th><th>Status</th><th>Last attended</th></tr></thead><tbody>';
  h+=p.items.map(m=>{
    const r=fuRec(m.id), last=fuLastEntry(m.id), checked=state.fuSelected.has(String(m.id))?' checked':'';
    return '<tr><td class="fu-check"><input type="checkbox" data-fu-select="'+escapeHtml(String(m.id))+'"'+checked+' aria-label="Select '+escapeHtml(m.name||'member')+'"></td>'
      +'<td><button type="button" class="fu-name" data-fu-person="'+escapeHtml(String(m.id))+'">'+escapeHtml(m.name||'')+'</button></td>'
      +'<td>'+escapeHtml(m.ageGroup||m.group||'')+'</td><td>'+escapeHtml(m.role||m.responsibility||'')+'</td><td>'+escapeHtml(last?fuFmtFull(last.date):'Not contacted yet')+'</td>'
      +'<td>'+fuStatusLabel(m)+'</td><td>'+escapeHtml(r&&r.lastAttended?fuFmtFull(r.lastAttended):'—')+'</td></tr>';
  }).join('');
  return h+'</tbody></table></div>'+fuPaginationHtml(key,p)+'</div>';
}
function fuSelectedIds(){ return Array.from(state.fuSelected).filter(id=>memberById(id)).map(String); }
function fuUpdateBulkBar(){
  const bar=document.getElementById('fuBulkBar'); if(!bar)return; const ids=fuSelectedIds();
  bar.style.display=ids.length?'flex':'none'; const count=document.getElementById('fuSelectedCount'); if(count)count.textContent=ids.length+' selected';
}
function fuBindSelection(body){
  body.querySelectorAll('[data-fu-select]').forEach(cb=>cb.addEventListener('change',()=>{
    const id=String(cb.dataset.fuSelect); if(cb.checked)state.fuSelected.add(id);else state.fuSelected.delete(id); renderFollowup();
  }));
  body.querySelectorAll('[data-fu-select-page]').forEach(cb=>cb.addEventListener('change',()=>{
    const list=fuFollowupList(), p=fuPaginate('all',list);
    p.items.forEach(m=>{const id=String(m.id);if(cb.checked)state.fuSelected.add(id);else state.fuSelected.delete(id);}); renderFollowup();
  }));
}
function fuSortFollowupList(list){
  const dir=state.fuSortDir==='desc'?-1:1;
  const val=m=>{
    const r=fuRec(m.id), last=fuLastEntry(m.id);
    if(state.fuSort==='responsibility') return String(m.role||m.responsibility||'').toLowerCase();
    if(state.fuSort==='group') return String(m.ageGroup||m.group||'').toLowerCase();
    if(state.fuSort==='name') return String(m.name||'').toLowerCase();
    if(state.fuSort==='lastFollowup') return last?String(last.date):'';
    if(state.fuSort==='lastAttended') return r&&r.lastAttended?String(r.lastAttended):'';
    return String(fuStatusLabel(m)||'').toLowerCase();
  };
  return list.slice().sort((a,b)=>{const av=val(a),bv=val(b);if(av===bv)return String(a.name||'').localeCompare(String(b.name||''));return av<bv?-1*dir:1*dir;});
}
async function refreshFollowupData(){
  const btn=document.getElementById('fuRefreshBtn');
  if(btn){btn.disabled=true;btn.textContent='Running…';}
  try{await loadFollowup();await autoLogSundayAbsences(true);await loadFollowup();renderFollowup();}
  catch(e){alert('Could not refresh follow-up data: '+(e&&e.message?e.message:e));}
  finally{if(btn){btn.disabled=false;btn.textContent='↻ Run / Refresh';}}
}
function renderFollowup(){
  const all=fuSortFollowupList(fuFollowupList());
  const due=all.filter(m=>fuIsDue(m.id));
  const noreply=all.filter(m=>fuFollowupStatus(m)==='noreply');
  const replied=all.filter(m=>fuFollowupStatus(m)==='replied');
  const back=all.filter(m=>fuFollowupStatus(m)==='back');
  const badge=document.getElementById('followupTabCount'), n=due.length+noreply.length+replied.length;
  badge.textContent=n?String(n):'';
  const strip=document.getElementById('fuStrip');
  strip.innerHTML=fuStat('noreply',noreply.length,'Waiting on a reply')+fuStat('replied',replied.length,'Replied, not back')+fuStat('back',back.length,'Came back');
  strip.querySelectorAll('[data-fu-focus]').forEach(b=>b.addEventListener('click',()=>{state.fuFocus=state.fuFocus===b.dataset.fuFocus?null:b.dataset.fuFocus;renderFollowup();}));
  const body=document.getElementById('fuBody'), f=state.fuFocus;
  let list=all;
  if(f==='noreply') list=noreply;
  else if(f==='replied') list=replied;
  else if(f==='back') list=back;
  else if(f==='due') list=due;
  let out='<div class="fu-bulkbar" id="fuBulkBar" style="display:none;"><span class="fu-selected-count" id="fuSelectedCount">0 selected</span><div class="fu-bulk-actions"><button type="button" class="ghost" id="fuBulkLogBtn">Log a follow-up</button><button type="button" class="primary" id="fuBulkCameBtn">Came to church</button><button type="button" class="ghost" id="fuClearSelectedBtn">Clear</button></div></div>';
  out+=fuSectionPaged('Follow-up list','select people below to log a follow-up or mark that they came to church','fu-r-replied','all',list,'No follow-up records found.');
  body.innerHTML=out;
  body.querySelectorAll('[data-fu-person]').forEach(b=>b.addEventListener('click',()=>fuOpenPerson(b.dataset.fuPerson)));
  body.querySelectorAll('[data-fu-prev]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.fuPrev;state.fuPages[k]=Math.max(1,(state.fuPages[k]||1)-1);renderFollowup();}));
  body.querySelectorAll('[data-fu-next]').forEach(b=>b.addEventListener('click',()=>{const k=b.dataset.fuNext;state.fuPages[k]=(state.fuPages[k]||1)+1;renderFollowup();}));
  fuBindSelection(body); fuUpdateBulkBar();
  document.getElementById('fuBulkLogBtn')?.addEventListener('click',()=>{const ids=fuSelectedIds();if(ids.length)fuOpenBulkLog(ids);});
  document.getElementById('fuBulkCameBtn')?.addEventListener('click',()=>{const ids=fuSelectedIds();if(ids.length)fuOpenBulkCame(ids);});
  document.getElementById('fuClearSelectedBtn')?.addEventListener('click',()=>{state.fuSelected.clear();renderFollowup();});
}

// ---------- Follow-up sheets (modal) ----------
function fuOpenSheet(html){
  const back = document.createElement('div');
  back.className = 'modal-backdrop open';
  back.id = 'fuScrim';
  back.innerHTML = '<div class="modal-card" role="dialog" aria-modal="true">'+html+'</div>';
  document.body.appendChild(back);
  back.addEventListener('click', e=>{ if(e.target===back) fuCloseSheet(); });
  const f = back.querySelector('input,textarea,select,button');
  if(f) f.focus();
}
function fuCloseSheet(){ const s=document.getElementById('fuScrim'); if(s) s.remove(); }

function fuOpenPerson(id){
  const m = memberById(id); if(!m) return;
  const r = fuRec(id), es = fuEntries(id).slice().reverse();
  const sub = [m.ageGroup||m.group, m.role, m.area].filter(Boolean).join(' · ') || 'No group listed';
  const face = m.descriptor ? '<span class="fu-face-yes">Face on file</span>' : '<span class="fu-face-no">No face enrolled</span>';
  let tl='';
  // Only add a standalone "Came to church" line when that visit was marked
  // by hand — a scanned visit already appears as its own timeline entry.
  const attLogged = r && r.lastAttended && es.some(e=>!fuIsContact(e) && e.date === r.lastAttended);
  if(r && r.lastAttended && !attLogged) tl += '<div class="it att"><div class="dt">'+fuFmtFull(r.lastAttended)+'</div><div class="tx">Came to church</div></div>';
  tl += es.map(e=>{
    // A check-in is attendance, not outreach — show it as such, with no
    // "replied / no reply" wording, which only makes sense for a contact.
    if(!fuIsContact(e)) return '<div class="it att"><div class="dt">'+fuFmtFull(e.date)
      +'</div><div class="tx">Scanned in at church</div></div>';
    return '<div class="it'+(e.replied?' yes':'')+'"><div class="dt"><span class="fu-entry-actions"><button type="button" class="fu-delete-entry" data-fu-delete="'+escapeHtml(e.id||'')+'" data-fu-member="'+escapeHtml(id)+'">Delete</button></span>'+fuFmtFull(e.date)+' · '+escapeHtml(e.method)
      +(e.replied?' · replied':' · no reply')+(e.next?' · next '+fuFmt(e.next):'')+'</div>'
      + (e.reply?'<div class="tx">'+escapeHtml(e.reply)+'</div>':'')
      + (e.prayer?'<div class="fu-pray">Prayer: '+escapeHtml(e.prayer)+'</div>':'')+'</div>';
  }).join('');
  if(!tl) tl = '<div class="it"><div class="tx" style="color:var(--ink-light)">No follow-up logged yet.</div></div>';
  fuOpenSheet('<h3>'+escapeHtml(m.name)+'</h3><div class="msg" style="border:none;background:none;padding:0;margin:-10px 0 14px;">'
    + escapeHtml(sub) + ' · ' + face + '</div>'
    + '<div class="modal-actions" style="justify-content:flex-start;">'
    + '<button class="primary" id="fuGoLog">Log a follow-up</button>'
    + '<button class="ghost" id="fuGoCame">Came to church</button></div>'
    + '<div class="fu-tl">'+tl+'</div>'
    + '<div class="modal-actions"><button class="ghost" id="fuCloseBtn">Close</button></div>');
  document.getElementById('fuCloseBtn').addEventListener('click', fuCloseSheet);
  document.getElementById('fuGoLog').addEventListener('click', ()=>{ fuCloseSheet(); fuOpenLog(id); });
  document.getElementById('fuGoCame').addEventListener('click', ()=>{ fuCloseSheet(); fuOpenCame(id); });
  document.querySelectorAll('[data-fu-delete]').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const entryId=btn.dataset.fuDelete, memberId=btn.dataset.fuMember, r=fuRec(memberId);
      if(!r || !Array.isArray(r.entries)) return;
      const entry=r.entries.find(e=>String(e.id)===String(entryId));
      if(!entry || !fuIsContact(entry)) return;
      const m2=memberById(memberId);
      if(!confirm('Delete this follow-up record for "'+(m2?.name||'this member')+'"?\n\nThis cannot be undone.')) return;
      r.entries=r.entries.filter(e=>String(e.id)!==String(entryId));
      if(r.entries.length===0 && !r.lastAttended) delete state.contacts[memberId];
      const ok=await saveFollowup();
      if(!ok){alert('Could not save the deletion. Please try again.');return;}
      fuCloseSheet(); renderFollowup(); showToast('Follow-up deleted');
    });
  });
}

function fuReportRange(period,anchorIso){
  const d=new Date((anchorIso||todayISO())+'T00:00:00'); let start,end,label;
  if(period==='week'){const monday=new Date(d);const off=(monday.getDay()+6)%7;monday.setDate(monday.getDate()-off);start=dateKey(monday);const sunday=new Date(monday);sunday.setDate(sunday.getDate()+6);end=dateKey(sunday);label='Week of '+fuFmtFull(start)+' – '+fuFmtFull(end);}
  else if(period==='month'){start=dateKey(new Date(d.getFullYear(),d.getMonth(),1));end=dateKey(new Date(d.getFullYear(),d.getMonth()+1,0));label=d.toLocaleDateString(undefined,{month:'long',year:'numeric'});}
  else{start=d.getFullYear()+'-01-01';end=d.getFullYear()+'-12-31';label=String(d.getFullYear());}
  return {start,end,label};
}
function fuReportRows(period,anchorIso){
  const range=fuReportRange(period,anchorIso),rows=[];
  state.members.forEach(m=>fuContacts(m.id).forEach(e=>{if(e.date>=range.start&&e.date<=range.end)rows.push({m,e});}));
  rows.sort((a,b)=>a.e.date<b.e.date?1:a.e.date>b.e.date?-1:String(a.m.name||'').localeCompare(String(b.m.name||'')));
  return {range,rows};
}
function renderFollowupReport(){
  const dateEl=document.getElementById('fuReportDate'); if(!dateEl)return; if(!dateEl.value)dateEl.value=todayISO();
  const period=state.fuReportPeriod||'week',data=fuReportRows(period,dateEl.value);
  document.getElementById('fuReportLabel').textContent=data.range.label+' · follow-ups recorded';
  [['week','fuReportWeekBtn'],['month','fuReportMonthBtn'],['year','fuReportYearBtn']].forEach(([k,id])=>{const b=document.getElementById(id);b.classList.toggle('primary',period===k);b.classList.toggle('ghost',period!==k);});
  const people=new Set(data.rows.map(x=>x.m.id)).size,replied=data.rows.filter(x=>x.e.replied).length,noReply=data.rows.filter(x=>!x.e.replied).length,visits=data.rows.filter(x=>x.e.method==='Visit').length;
  document.getElementById('fuReportSummary').innerHTML='<div class="fu-report-stat"><b>'+data.rows.length+'</b><span>Follow-ups logged</span></div><div class="fu-report-stat"><b>'+people+'</b><span>People contacted</span></div><div class="fu-report-stat"><b>'+replied+'</b><span>Replies</span></div><div class="fu-report-stat"><b>'+noReply+'</b><span>No reply yet</span></div><div class="fu-report-stat"><b>'+visits+'</b><span>Visits</span></div>';
  const size=25,totalPages=Math.max(1,Math.ceil(data.rows.length/size));state.fuReportPage=Math.min(Math.max(1,state.fuReportPage||1),totalPages);const start=(state.fuReportPage-1)*size,page=data.rows.slice(start,start+size);
  document.getElementById('fuReportTbody').innerHTML=page.map(x=>'<tr><td>'+escapeHtml(fuFmtFull(x.e.date))+'</td><td>'+escapeHtml(x.m.name||'')+'</td><td>'+escapeHtml(x.m.ageGroup||x.m.group||'')+'</td><td>'+escapeHtml(x.e.method||'')+'</td><td>'+escapeHtml(x.e.replied?'Yes':'No')+(x.e.reply?' · '+escapeHtml(x.e.reply):'')+'</td><td>'+escapeHtml(x.e.prayer||'')+'</td><td>'+escapeHtml(x.e.next?fuFmtFull(x.e.next):'')+'</td></tr>').join('');
  const pg=document.getElementById('fuReportPagination');pg.style.display=data.rows.length?'flex':'none';document.getElementById('fuReportPageInfo').textContent=data.rows.length?'Showing '+(start+1)+'–'+Math.min(start+size,data.rows.length)+' of '+data.rows.length:'';document.getElementById('fuReportPrevBtn').disabled=state.fuReportPage<=1;document.getElementById('fuReportNextBtn').disabled=state.fuReportPage>=totalPages;
}

function fuOpenBulkLog(ids){
  fuOpenSheet('<h3>Log a follow-up</h3><div class="msg" style="border:none;background:none;padding:0;margin:-10px 0 14px;">This will be logged for <strong>'+ids.length+'</strong> selected people.</div>'
    +'<div class="field"><label>Date</label><input type="date" id="fuDate" value="'+todayISO()+'"></div>'
    +'<div class="field"><label>How</label><div class="fu-seg" id="fuMethod"><button data-m="Message" class="on" type="button">Message</button><button data-m="Call" type="button">Call</button><button data-m="Visit" type="button">Visit</button></div></div>'
    +'<div class="field"><label>Did they reply?</label><div class="fu-seg" id="fuReplied"><button data-r="no" class="on" type="button">Not yet</button><button data-r="yes" type="button">Yes, they replied</button></div></div>'
    +'<div class="field"><label for="fuReply">What they said</label><textarea id="fuReply" rows="3" style="width:100%;padding:9px 10px;border:1px solid var(--line);font-family:inherit;font-size:14.5px;"></textarea></div>'
    +'<div class="field"><label for="fuPrayer">Prayer request</label><textarea id="fuPrayer" rows="2" style="width:100%;padding:9px 10px;border:1px solid var(--line);font-family:inherit;font-size:14.5px;"></textarea></div>'
    +'<div class="field"><label for="fuNext">Follow up again on</label><input type="date" id="fuNext"></div>'
    +'<div class="modal-actions"><button class="ghost" id="fuCancel">Cancel</button><button class="primary" id="fuSave">Save follow-up for '+ids.length+'</button></div>');
  document.querySelectorAll('#fuMethod button,#fuReplied button').forEach(b=>b.addEventListener('click',()=>{b.parentElement.querySelectorAll('button').forEach(x=>x.classList.remove('on'));b.classList.add('on');}));
  document.getElementById('fuCancel').addEventListener('click',fuCloseSheet);
  document.getElementById('fuSave').addEventListener('click',async()=>{
    const date=document.getElementById('fuDate').value||todayISO(),method=document.querySelector('#fuMethod .on').dataset.m,replied=document.querySelector('#fuReplied .on').dataset.r==='yes',reply=document.getElementById('fuReply').value.trim(),prayer=document.getElementById('fuPrayer').value.trim(),next=document.getElementById('fuNext').value||null;
    ids.forEach(id=>{const r=fuRec(id)||{lastAttended:null,entries:[]};const copy={lastAttended:r.lastAttended,entries:Array.isArray(r.entries)?r.entries.slice():[]};copy.entries.push({id:'e'+Date.now()+'-'+id,date,method,replied,reply,prayer,next});state.contacts[id]=copy;});
    const ok=await saveFollowup();if(!ok){alert('Could not save the follow-ups. Please try again.');return;}state.fuSelected.clear();fuCloseSheet();renderFollowup();showToast('Follow-up logged for '+ids.length+' people');
  });
}
function fuOpenBulkCame(ids){
  fuOpenSheet('<h3>Came to church</h3><div class="msg" style="border:none;background:none;padding:0;margin:-10px 0 14px;">This will mark <strong>'+ids.length+'</strong> selected people as having come to church.</div><div class="field"><label for="fuADate">Which Sunday</label><input type="date" id="fuADate" value="'+fuLastSunday()+'"></div><div class="modal-actions"><button class="ghost" id="fuCancel2">Cancel</button><button class="primary" id="fuSave2">Save for '+ids.length+'</button></div>');
  document.getElementById('fuCancel2').addEventListener('click',fuCloseSheet);
  document.getElementById('fuSave2').addEventListener('click',async()=>{const d=document.getElementById('fuADate').value||todayISO();for(const id of ids)await markFollowupAttendance(id,d,false);state.fuSelected.clear();fuCloseSheet();renderFollowup();showToast(ids.length+' people marked as back');});
}

function fuOpenLog(id){
  const m = memberById(id); if(!m) return;
  fuOpenSheet('<h3>Log a follow-up</h3><div class="msg" style="border:none;background:none;padding:0;margin:-10px 0 14px;">'+escapeHtml(m.name)+'</div>'
    + '<div class="field"><label>Date</label><input type="date" id="fuDate" value="'+todayISO()+'"></div>'
    + '<div class="field"><label>How</label><div class="fu-seg" id="fuMethod">'
      + '<button data-m="Message" class="on" type="button">Message</button><button data-m="Call" type="button">Call</button><button data-m="Visit" type="button">Visit</button></div></div>'
    + '<div class="field"><label>Did they reply?</label><div class="fu-seg" id="fuReplied">'
      + '<button data-r="no" class="on" type="button">Not yet</button><button data-r="yes" type="button">Yes, they replied</button></div></div>'
    + '<div class="field"><label for="fuReply">What they said</label><textarea id="fuReply" rows="3" style="width:100%;padding:9px 10px;border:1px solid var(--line);font-family:inherit;font-size:14.5px;"></textarea></div>'
    + '<div class="field"><label for="fuPrayer">Prayer request</label><textarea id="fuPrayer" rows="2" style="width:100%;padding:9px 10px;border:1px solid var(--line);font-family:inherit;font-size:14.5px;"></textarea></div>'
    + '<div class="field"><label for="fuNext">Follow up again on</label><input type="date" id="fuNext"></div>'
    + '<div class="modal-actions"><button class="ghost" id="fuCancel">Cancel</button><button class="primary" id="fuSave">Save follow-up</button></div>');
  document.querySelectorAll('#fuMethod button, #fuReplied button').forEach(b=>{
    b.addEventListener('click', ()=>{ b.parentElement.querySelectorAll('button').forEach(x=>x.classList.remove('on')); b.classList.add('on'); });
  });
  document.getElementById('fuCancel').addEventListener('click', fuCloseSheet);
  document.getElementById('fuSave').addEventListener('click', async ()=>{
    const date = document.getElementById('fuDate').value || todayISO();
    const method = document.querySelector('#fuMethod .on').dataset.m;
    const replied = document.querySelector('#fuReplied .on').dataset.r === 'yes';
    const reply = document.getElementById('fuReply').value.trim();
    const prayer = document.getElementById('fuPrayer').value.trim();
    const next = document.getElementById('fuNext').value || null;
    const r = fuRec(id) || {lastAttended:null, entries:[]};
    const copy = {lastAttended:r.lastAttended, entries:r.entries.slice()};
    copy.entries.push({id:'e'+Date.now(), date, method, replied, reply, prayer, next});
    state.contacts[id] = copy;
    fuCloseSheet();
    await saveFollowup();
    renderFollowup();
    showToast('Follow-up saved');
  });
}

// Start a follow-up for anyone on the roster, not just people already in a
// follow-up bucket. Sorted longest-absent first so the people you did not
// see on Sunday are at the top.
function fuOpenPicker(){
  const rows = state.members.map(m=>{
    const r = fuRec(m.id);
    const last = r && r.lastAttended ? r.lastAttended : null;
    return { m, last, days: last ? fuDaysBetween(last, todayISO()) : Infinity };
  }).sort((a,b)=>{
    if(a.days !== b.days) return b.days - a.days;
    return String(a.m.name||'').localeCompare(String(b.m.name||''));
  });

  fuOpenSheet('<h3>New follow-up</h3>'
    + '<div class="msg" style="border:none;background:none;padding:0;margin:-10px 0 12px;">'
    + 'Pick anyone on the roster. Longest away is listed first.</div>'
    + '<div class="field" style="margin:0;"><input type="text" id="fuPickSearch" placeholder="Search by name…" '
    + 'autocomplete="off" style="width:100%;padding:9px 10px;border:1px solid var(--line);font-family:inherit;font-size:14.5px;"></div>'
    + '<div class="fu-pick-list" id="fuPickList"></div>'
    + '<div class="modal-actions"><button class="ghost" id="fuPickCancel">Cancel</button></div>');

  const listEl = document.getElementById('fuPickList');

  function draw(q){
    const term = (q||'').trim().toLowerCase();
    const shown = rows.filter(x=>String(x.m.name||'').toLowerCase().includes(term)).slice(0, 80);
    if(!shown.length){ listEl.innerHTML = '<div class="fu-empty" style="padding:14px;">No one matches that name.</div>'; return; }
    listEl.innerHTML = shown.map(x=>{
      const sub = [x.m.ageGroup||x.m.group, x.m.area].filter(Boolean).join(' · ') || 'No group listed';
      const seen = x.last ? 'last seen '+fuFmt(x.last) : 'never recorded';
      const away = x.days === Infinity || x.days >= 14 ? ' away' : '';
      return '<button type="button" class="fu-pick" data-fu-pick="'+x.m.id+'">'
        + '<span><b>'+escapeHtml(x.m.name||'')+'</b><small>'+escapeHtml(sub)+'</small></span>'
        + '<span class="fu-seen'+away+'">'+escapeHtml(seen)+'</span></button>';
    }).join('')
      + (rows.filter(x=>String(x.m.name||'').toLowerCase().includes(term)).length > 80
        ? '<div class="fu-empty" style="padding:10px;">More matches — keep typing to narrow it down.</div>' : '');
    listEl.querySelectorAll('[data-fu-pick]').forEach(b=>{
      b.addEventListener('click', ()=>{ const id=b.dataset.fuPick; fuCloseSheet(); fuOpenLog(id); });
    });
  }

  draw('');
  const search = document.getElementById('fuPickSearch');
  search.addEventListener('input', ()=>draw(search.value));
  search.focus();
  document.getElementById('fuPickCancel').addEventListener('click', fuCloseSheet);
}

document.getElementById('fuNewBtn').addEventListener('click', fuOpenPicker);
document.getElementById('fuRefreshBtn')?.addEventListener('click', refreshFollowupData);
document.getElementById('fuSortSelect')?.addEventListener('change', e=>{state.fuSort=e.target.value;renderFollowup();});
document.getElementById('fuSortDir')?.addEventListener('change', e=>{state.fuSortDir=e.target.value;renderFollowup();});
document.getElementById('fuReportWeekBtn').addEventListener('click',()=>{state.fuReportPeriod='week';state.fuReportPage=1;renderFollowupReport();});
document.getElementById('fuReportMonthBtn').addEventListener('click',()=>{state.fuReportPeriod='month';state.fuReportPage=1;renderFollowupReport();});
document.getElementById('fuReportYearBtn').addEventListener('click',()=>{state.fuReportPeriod='year';state.fuReportPage=1;renderFollowupReport();});
document.getElementById('fuReportDate').addEventListener('change',()=>{state.fuReportPage=1;renderFollowupReport();});
document.getElementById('fuReportPrevBtn').addEventListener('click',()=>{state.fuReportPage=Math.max(1,(state.fuReportPage||1)-1);renderFollowupReport();});
document.getElementById('fuReportNextBtn').addEventListener('click',()=>{state.fuReportPage=(state.fuReportPage||1)+1;renderFollowupReport();});

function fuLastSunday(){ const d=new Date(); d.setDate(d.getDate()-d.getDay());
  return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }
function fuOpenCame(id){
  const m = memberById(id); if(!m) return;
  fuOpenSheet('<h3>Came to church</h3><div class="msg" style="border:none;background:none;padding:0;margin:-10px 0 14px;">'+escapeHtml(m.name)+'</div>'
    + '<div class="field"><label for="fuADate">Which Sunday</label><input type="date" id="fuADate" value="'+fuLastSunday()+'"></div>'
    + '<div class="modal-actions"><button class="ghost" id="fuCancel2">Cancel</button><button class="primary" id="fuSave2">Save</button></div>');
  document.getElementById('fuCancel2').addEventListener('click', fuCloseSheet);
  document.getElementById('fuSave2').addEventListener('click', async ()=>{
    const d = document.getElementById('fuADate').value || todayISO();
    await markFollowupAttendance(id, d, false);
    fuCloseSheet();
    renderFollowup();
    showToast(m.name.split(' ')[0]+' marked as back');
  });
}

function exportFollowupCsv(){
  const rows=[['Name','Group','Area','Date','How','Replied','What they said','Prayer request','Next follow-up','Last attended']];
  for(const m of state.members){
    const r = fuRec(m.id); if(!r) continue;
    for(const e of fuContacts(m.id))
      rows.push([m.name, m.ageGroup||m.group||'', m.area||'', e.date, e.method, e.replied?'Yes':'No', e.reply||'', e.prayer||'', e.next||'', r.lastAttended||'']);
  }
  const csv = rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n');
  downloadText(csv, 'follow-ups-'+todayISO()+'.csv', 'text/csv;charset=utf-8');
}

function exportFollowupReportCsv(){
  const dateEl=document.getElementById('fuReportDate');
  const period=state.fuReportPeriod||'week';
  const anchor=dateEl && dateEl.value ? dateEl.value : todayISO();
  const data=fuReportRows(period,anchor);
  if(!data.rows.length){ showToast('No follow-up records in this period.'); return; }
  const rows=[['Date','Name','Group','How','Replied','What they said','Prayer request','Next follow-up','Last attended']];
  data.rows.forEach(x=>{
    const e=x.e, r=fuRec(x.m.id)||{};
    rows.push([e.date,x.m.name||'',x.m.ageGroup||x.m.group||'',e.method||'',e.replied?'Yes':'No',e.reply||'',e.prayer||'',e.next||'',r.lastAttended||'']);
  });
  const csv='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(',')).join('\r\n');
  downloadText(csv,'follow-up-'+period+'-'+anchor+'.csv','text/csv;charset=utf-8');
  showToast('Follow-up report exported.');
}

// ---------- Realtime sync (Supabase only) ----------
// Keeps multiple devices in sync: when a follow-up, member edit, or
// attendance record is saved on one phone/laptop, the others pick it up
// live without a manual refresh.
function setupRealtimeSync(){
  if(!supa) return;
  supa.channel('kv-sync').on('postgres_changes', {event:'*', schema:'public', table:'kv'}, payload=>{
    const row = payload.new || payload.old;
    if(!row || !row.key) return;
    const key = row.key, value = payload.new ? payload.new.value : null;
    if(key === 'members' && Array.isArray(value)){
      state.members = value.map(m => ({...m, fromRoster: m.fromRoster !== false}));
      rebuildMatcher();
      if(document.getElementById('panel-directory').classList.contains('active')) renderMembers();
      if(document.getElementById('panel-followup').classList.contains('active')) renderFollowup();
    } else if(key === 'followupContacts' && value && typeof value === 'object'){
      state.contacts = value;
      if(document.getElementById('panel-followup').classList.contains('active')) renderFollowup();
      else { const badge=document.getElementById('followupTabCount'); const n=fuNeedsAttentionCount(); badge.textContent = n?String(n):''; }
    } else if(key === 'followupSettings' && value && typeof value === 'object'){
      state.followupSettings = {enabled:value.enabled !== false, groups:{Kids:true, Youth:true, Yamo:true, Men:true, Ladies:true, ...(value.groups||{})}};
      renderFollowupSettings();
      if(document.getElementById('panel-followup').classList.contains('active')) renderFollowup();
    } else if(key === 'attendance:'+state.todayKey && Array.isArray(value)){
      state.attendanceToday = value;
      renderTodayList();
    }
  }).subscribe();
}

// ---------- Init ----------
// ---------- Authentication ----------
// Uses Supabase Auth. Accounts are created by you in the Supabase dashboard
// (Authentication -> Users -> Add user). Password reset is a real emailed
// link handled by Supabase, not a value stored in this file.
//
// IMPORTANT: this login controls the app's UI. It does NOT by itself stop
// someone from reading the database directly with the anon key in this file.
// To actually protect the data, turn on Row Level Security for the `kv`
// table so only signed-in users can read or write it. See the notes below.

const authGate = document.getElementById('authGate');
const appRoot = document.getElementById('appRoot');
const authMsg = document.getElementById('authMsg');
let appStarted = false;

function authShow(view){
  document.getElementById('authSignin').style.display = view==='signin' ? 'block' : 'none';
  document.getElementById('authForgot').style.display = view==='forgot' ? 'block' : 'none';
  document.getElementById('authRecovery').style.display = view==='recovery' ? 'block' : 'none';
  const sub = document.getElementById('authSub');
  sub.textContent = view==='forgot' ? 'Reset your password'
                  : view==='recovery' ? 'Choose a new password'
                  : 'Sign in to continue';
}

function authSay(text, kind){
  authMsg.innerHTML = '<div class="msg'+(kind ? ' '+kind : '')+'">'+escapeHtml(text)+'</div>';
}

function showAuthGate(){
  authGate.style.display = 'flex';
  appRoot.style.display = 'none';
}

// Boot the app once, after a valid session exists.
async function startApp(session){
  authGate.style.display = 'none';
  appRoot.style.display = '';
  document.getElementById('accountEmail').textContent = session?.user?.email || '';
  if(appStarted) return;
  appStarted = true;
  await init();
}

if(!supa){
  // No Supabase configured — there is no real place to check a password
  // against, so don't pretend. Run the app and say so plainly.
  authGate.style.display = 'none';
  appRoot.style.display = '';
  document.getElementById('accountRow').style.display = 'none';
  init();
} else {
  supa.auth.onAuthStateChange((event, session)=>{
    if(event === 'PASSWORD_RECOVERY'){
      showAuthGate();
      authShow('recovery');
      authSay('Enter a new password for your account.', '');
      return;
    }
    if(event === 'SIGNED_OUT'){
      showAuthGate();
      authShow('signin');
      authMsg.innerHTML = '';
    }
  });

  (async ()=>{
    // A recovery link lands here with tokens in the URL hash.
    const hash = window.location.hash || '';
    if(hash.includes('type=recovery')){
      showAuthGate();
      authShow('recovery');
      authSay('Enter a new password for your account.', '');
      return;
    }
    if(hash.includes('error_description=')){
      showAuthGate();
      authShow('signin');
      const m = decodeURIComponent((hash.match(/error_description=([^&]+)/)||[])[1]||'').replace(/\+/g,' ');
      authSay(m || 'That link is no longer valid. Request a new one.', 'err');
      return;
    }

    const { data } = await supa.auth.getSession();
    if(data && data.session){ await startApp(data.session); }
    else { showAuthGate(); authShow('signin'); }
  })();

  document.getElementById('authSigninBtn').addEventListener('click', async ()=>{
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    if(!email || !password){ authSay('Enter your email and password.', 'err'); return; }
    const btn = document.getElementById('authSigninBtn');
    btn.disabled = true; authSay('Signing in…', '');
    const { data, error } = await supa.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    if(error){
      authSay(error.message === 'Invalid login credentials'
        ? 'That email and password do not match an account.' : error.message, 'err');
      return;
    }
    document.getElementById('authPassword').value = '';
    authMsg.innerHTML = '';
    await startApp(data.session);
  });

  document.getElementById('authPassword').addEventListener('keydown', e=>{
    if(e.key === 'Enter') document.getElementById('authSigninBtn').click();
  });

  document.getElementById('authForgotLink').addEventListener('click', ()=>{
    document.getElementById('authResetEmail').value = document.getElementById('authEmail').value.trim();
    authShow('forgot');
    authMsg.innerHTML = '';
  });

  document.getElementById('authBackToSignin').addEventListener('click', ()=>{
    authShow('signin');
    authMsg.innerHTML = '';
  });

  document.getElementById('authSendResetBtn').addEventListener('click', async ()=>{
    const email = document.getElementById('authResetEmail').value.trim();
    if(!email){ authSay('Enter the email for your account.', 'err'); return; }
    const btn = document.getElementById('authSendResetBtn');
    btn.disabled = true; authSay('Sending…', '');
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await supa.auth.resetPasswordForEmail(email, { redirectTo });
    btn.disabled = false;
    // Deliberately the same message either way, so this can't be used to
    // discover which email addresses have accounts.
    if(error) console.warn('Reset email error:', error.message);
    authSay('If an account exists for that email, a reset link is on its way. Check the inbox and spam folder.', 'ok');
  });

  document.getElementById('authSetPasswordBtn').addEventListener('click', async ()=>{
    const p1 = document.getElementById('authNewPassword').value;
    const p2 = document.getElementById('authNewPassword2').value;
    if(p1.length < 8){ authSay('Use at least 8 characters.', 'err'); return; }
    if(p1 !== p2){ authSay('The two passwords do not match.', 'err'); return; }
    const btn = document.getElementById('authSetPasswordBtn');
    btn.disabled = true; authSay('Saving…', '');
    const { error } = await supa.auth.updateUser({ password: p1 });
    btn.disabled = false;
    if(error){ authSay(error.message, 'err'); return; }
    history.replaceState(null, '', window.location.pathname);
    document.getElementById('authNewPassword').value = '';
    document.getElementById('authNewPassword2').value = '';
    const { data } = await supa.auth.getSession();
    if(data && data.session){ authMsg.innerHTML = ''; await startApp(data.session); }
    else { authShow('signin'); authSay('Password updated. Sign in with your new password.', 'ok'); }
  });

  document.getElementById('signOutBtn').addEventListener('click', async ()=>{
    if(!confirm('Sign out of the church app on this device?')) return;
    await supa.auth.signOut();
    window.location.reload();
  });

  document.getElementById('changePasswordBtn').addEventListener('click', async ()=>{
    const f1=document.getElementById('setPw1'), f2=document.getElementById('setPw2'), msg=document.getElementById('setPwMsg');
    if(f1.value.length < 8){ msg.textContent='Use at least 8 characters.'; return; }
    if(f1.value !== f2.value){ msg.textContent='The two passwords do not match.'; return; }
    const { error } = await supa.auth.updateUser({ password: f1.value });
    if(error){ msg.textContent='Could not change password: ' + error.message; return; }
    f1.value=f2.value=''; msg.textContent='Password updated.';
  });
}

async function init(){
  await loadModels();
  await loadMembers();
  await loadFollowup();
  state.attendanceToday = await loadAttendance(state.todayKey);
  // Build the follow-up list from Sunday absences after Sunday services are over.
  // This is intentionally done before rendering so the new absence records appear immediately.
  await autoLogSundayAbsences();
  renderTodayList();
  renderFollowup();
  await ensureCheckinCamera();
  startScanLoop();
  document.getElementById('memberCountText').textContent =
    state.members.filter(m=>m.descriptor).length + ' of ' + state.members.length + ' enrolled';
  setupRealtimeSync();
  if(!usingSharedStorage){
    const n = document.getElementById('browserNotice');
    if(n){ n.style.display='block'; n.className='msg err'; n.textContent='Supabase is required. Church data is not being stored in this browser.'; }
  }
}
