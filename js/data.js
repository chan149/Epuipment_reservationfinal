/*
 * Sample data for the Campus Lab Hardware Reservation System (UI prototype).
 *
 * There is no database or backend in this capstone. build() returns a fresh,
 * in-memory copy of the sample records every time the page loads, so changes made
 * in the interface are lost on refresh (or when "Reset sample data" is pressed).
 * Dates are generated relative to today so the schedule screens always show
 * realistic upcoming, current, and overdue examples.
 */
(function () {
  var H = 36e5, D = 864e5;

  function build(now) {
    var day0 = new Date(now);
    day0.setHours(0, 0, 0, 0);
    function at(d, h, m) {
      return new Date(day0.getTime() + d * D + h * H + (m || 0) * 6e4).toISOString();
    }

    var labs = [
      { id: 'IT', code: 'ITL', name: 'IT Laboratory',
        cats: ['Computing', 'Microcontrollers', 'Networking', 'Test & Measurement', 'Presentation'],
        rules: { lead: 1, max: 7, endorse: false } },
      { id: 'SCI', code: 'SCL', name: 'Science Laboratory',
        cats: ['Microscopy', 'Weighing', 'Sample Preparation', 'Measurement', 'Glassware & Apparatus'],
        rules: { lead: 2, max: 3, endorse: true } },
      { id: 'FT', code: 'FTL', name: 'Food Technology Laboratory',
        cats: ['Processing', 'Analysis', 'Cooking & Storage'],
        rules: { lead: 2, max: 3, endorse: true } },
      { id: 'FAS', code: 'FAL', name: 'Fisheries and Aquatic Sciences Laboratory',
        cats: ['Water Quality', 'Field Gear', 'Culture'],
        rules: { lead: 1, max: 5, endorse: false } }
    ];

    function eq(id, lab, cat, name, desc, total, loc, cond, spec) {
      return { id: id, lab: lab, cat: cat, name: name, desc: desc, total: total, loc: loc, cond: cond, spec: !!spec };
    }
    var equipment = [
      eq('ITL-001', 'IT', 'Computing', 'Laptop, Core i5', '14-inch, 8 GB RAM, Windows 11', 12, 'Cabinet A, Room 201', 'Good'),
      eq('ITL-002', 'IT', 'Microcontrollers', 'Arduino Uno starter kit', 'Board, USB cable, sensors, breadboard', 15, 'Cabinet B, Room 201', 'Good'),
      eq('ITL-003', 'IT', 'Microcontrollers', 'Raspberry Pi 4 Model B', '4 GB with power supply and case', 10, 'Cabinet B, Room 201', 'Good'),
      eq('ITL-004', 'IT', 'Networking', 'Managed switch, 24-port', 'Gigabit, rack-mountable', 4, 'Rack 1, Room 203', 'Good'),
      eq('ITL-005', 'IT', 'Networking', 'RJ45 crimping tool kit', 'Crimper, cable tester, connectors', 6, 'Cabinet C, Room 203', 'Fair'),
      eq('ITL-006', 'IT', 'Test & Measurement', 'Digital multimeter', 'Handheld, auto-ranging', 8, 'Cabinet C, Room 203', 'Fair'),
      eq('ITL-007', 'IT', 'Presentation', 'LCD projector', '3,500 lumens, HDMI and VGA', 3, 'Storage, Room 201', 'Good'),
      eq('SCL-001', 'SCI', 'Microscopy', 'Compound microscope', 'Binocular, 40x to 1000x', 20, 'Cabinet 1, Science Room 101', 'Good'),
      eq('SCL-002', 'SCI', 'Weighing', 'Analytical balance', '0.1 mg readability', 4, 'Balance room', 'Good', true),
      eq('SCL-003', 'SCI', 'Sample Preparation', 'Benchtop centrifuge', '6-place rotor', 2, 'Science Room 102', 'Good', true),
      eq('SCL-004', 'SCI', 'Sample Preparation', 'Hot plate with magnetic stirrer', 'Ceramic top, 5-inch', 6, 'Cabinet 2, Science Room 101', 'Good'),
      eq('SCL-005', 'SCI', 'Measurement', 'Portable pH meter', 'With buffer solutions', 5, 'Cabinet 3, Science Room 101', 'Fair'),
      eq('SCL-006', 'SCI', 'Glassware & Apparatus', 'Beaker set, borosilicate', '50 to 1000 mL, set of 6', 30, 'Shelf G2, Science Room 101', 'Good'),
      eq('SCL-007', 'SCI', 'Glassware & Apparatus', 'Bunsen burner set', 'Burner, tubing, striker', 10, 'Cabinet 2, Science Room 101', 'Good'),
      eq('FTL-001', 'FT', 'Processing', 'Food processor', '1.5 L, 600 W', 4, 'Prep Room 1', 'Good'),
      eq('FTL-002', 'FT', 'Analysis', 'Hand refractometer (Brix)', '0 to 32 degrees Brix', 5, 'Analysis Room', 'Good'),
      eq('FTL-003', 'FT', 'Analysis', 'Moisture analyzer', 'Halogen, 0.001 g readability', 2, 'Analysis Room', 'Good', true),
      eq('FTL-004', 'FT', 'Analysis', 'Water activity meter', 'Benchtop', 1, 'Analysis Room', 'Fair', true),
      eq('FTL-005', 'FT', 'Analysis', 'Digital probe thermometer', '-50 to 300 degrees C', 10, 'Cabinet F1, Prep Room 1', 'Good'),
      eq('FTL-006', 'FT', 'Cooking & Storage', 'Hot air oven', 'Forced convection, 50 L', 2, 'Prep Room 2', 'Good'),
      eq('FTL-007', 'FT', 'Cooking & Storage', 'Vacuum sealer', 'Chamber type', 3, 'Prep Room 2', 'Needs repair'),
      eq('FAL-001', 'FAS', 'Water Quality', 'Dissolved oxygen meter', 'Portable with probe', 4, 'Cabinet W1, Fisheries Lab', 'Good'),
      eq('FAL-002', 'FAS', 'Water Quality', 'Salinity refractometer', '0 to 100 ppt', 4, 'Cabinet W1, Fisheries Lab', 'Good'),
      eq('FAL-003', 'FAS', 'Field Gear', 'Secchi disk', '20 cm, marked line', 6, 'Field gear room', 'Good'),
      eq('FAL-004', 'FAS', 'Field Gear', 'Plankton net', '50 micron mesh, 30 cm mouth', 5, 'Field gear room', 'Fair'),
      eq('FAL-005', 'FAS', 'Field Gear', 'Cast net', '8 ft, 1-inch mesh', 6, 'Field gear room', 'Good'),
      eq('FAL-006', 'FAS', 'Culture', 'Aquarium aerator set', 'Air pump, tubing, air stones', 8, 'Culture room', 'Good'),
      eq('FAL-007', 'FAS', 'Culture', 'Digital fish scale', '5 kg, 1 g readability', 3, 'Culture room', 'Fair')
    ];

    function user(id, name, short, username, role, extra) {
      var u = { id: id, name: name, short: short, username: username, role: role, active: true, unit: '', lab: '', adviserId: '', suspendedUntil: '' };
      for (var k in extra) u[k] = extra[k];
      return u;
    }
    var users = [
      user('u1', 'Ana Dizon', 'Ana', 'ana.dizon', 'student', { unit: 'BS Information Technology', sid: '2023-0142', adviserId: 'u4' }),
      user('u2', 'Mark Villanueva', 'Mark', 'mark.villanueva', 'student', { unit: 'BS Information Technology', sid: '2022-0377', adviserId: 'u4' }),
      user('u3', 'Joy Patalinghug', 'Joy', 'joy.patalinghug', 'student', { unit: 'BS Fisheries', sid: '2023-0561', adviserId: 'u5' }),
      user('u4', 'Prof. Ramon Santos', 'Prof. Santos', 'ramon.santos', 'faculty', { unit: 'Institute of Computing' }),
      user('u5', 'Prof. Liza Abad', 'Prof. Abad', 'liza.abad', 'faculty', { unit: 'Fisheries Department' }),
      user('u6', 'Carla Reyes', 'Ms. Reyes', 'carla.reyes', 'staff', { unit: 'Laboratory Administrator', lab: 'IT' }),
      user('u7', 'Dennis Cruz', 'Mr. Cruz', 'dennis.cruz', 'staff', { unit: 'Laboratory Staff', lab: 'SCI' }),
      user('u8', 'Hanna Lim', 'Ms. Lim', 'hanna.lim', 'staff', { unit: 'Laboratory Staff', lab: 'FT' }),
      user('u9', 'Eric Gomez', 'Mr. Gomez', 'eric.gomez', 'staff', { unit: 'Laboratory Staff', lab: 'FAS' })
    ];

    function res(n, userId, itemId, qty, sd, sh, ed, eh, purpose, status, extra) {
      var r = { id: 'R' + n, code: '',
        userId: userId, itemId: itemId, qty: qty, start: at(sd, sh), end: at(ed, eh), purpose: purpose,
        status: status, createdAt: at(0, 8), endorsedBy: '', endorsedAt: '', decidedBy: '', decidedAt: '', note: '',
        release: null, ret: null };
      for (var k in extra) r[k] = extra[k];
      return r;
    }
    var reservations = [
      res(1, 'u1', 'SCL-001', 2, 1, 8, 1, 17, 'Cell structure observation, BIO 101 laboratory activity', 'Approved',
        { createdAt: at(-3, 10), endorsedBy: 'u4', endorsedAt: at(-2, 9), decidedBy: 'u7', decidedAt: at(-1, 11) }),
      res(2, 'u1', 'ITL-001', 1, -1, 9, 1, 17, 'Capstone user interface testing', 'Released',
        { createdAt: at(-4, 10), decidedBy: 'u6', decidedAt: at(-3, 9), remindSoon: true,
          release: { at: at(-1, 9, 20), by: 'u6', qty: 1, cond: 'Good', notes: '' } }),
      res(3, 'u2', 'ITL-002', 3, -4, 8, -1, 17, 'Embedded systems class project', 'Released',
        { createdAt: at(-7, 9), decidedBy: 'u6', decidedAt: at(-6, 10), remindOver: true,
          release: { at: at(-4, 8, 30), by: 'u6', qty: 3, cond: 'Good', notes: '' } }),
      res(4, 'u2', 'ITL-003', 2, 3, 8, 5, 17, 'IoT prototype for Embedded Systems', 'Pending approval',
        { createdAt: at(0, 9) }),
      res(5, 'u1', 'SCL-002', 1, 4, 9, 4, 12, 'Weighing reagents for the chemistry laboratory activity', 'Pending endorsement',
        { createdAt: at(0, 10) }),
      res(6, 'u4', 'ITL-007', 1, 0, 8, 0, 17, 'Lecture, Systems Analysis and Design', 'Approved',
        { createdAt: at(-2, 14), decidedBy: 'u6', decidedAt: at(-1, 9) }),
      res(7, 'u3', 'FAL-001', 2, -9, 8, -8, 17, 'Pond water quality sampling', 'Returned',
        { createdAt: at(-12, 9), endorsedAt: '', decidedBy: 'u9', decidedAt: at(-11, 10),
          release: { at: at(-9, 8, 15), by: 'u9', qty: 2, cond: 'Good', notes: '' },
          ret: { at: at(-8, 16, 40), by: 'u9', qty: 2, cond: 'Good', notes: '' } }),
      res(8, 'u2', 'ITL-006', 1, -6, 9, -5, 17, 'Basic electronics circuits laboratory', 'Returned',
        { createdAt: at(-9, 9), decidedBy: 'u6', decidedAt: at(-8, 9),
          release: { at: at(-6, 9, 10), by: 'u6', qty: 1, cond: 'Good', notes: '' },
          ret: { at: at(-5, 16, 50), by: 'u6', qty: 1, cond: 'Fair', notes: 'Test lead worn; replaced with a spare lead.' } }),
      res(9, 'u1', 'SCL-003', 1, 2, 9, 2, 15, 'Centrifugation of sample extracts', 'Rejected',
        { createdAt: at(-2, 15), endorsedBy: 'u4', endorsedAt: at(-2, 16), decidedBy: 'u7', decidedAt: at(-1, 13),
          note: 'Specialized equipment. Operator training must be confirmed with the laboratory head before this can be approved.' }),
      res(10, 'u3', 'FAL-005', 2, 2, 8, 3, 17, 'Coastal fish sampling, Fisheries 102', 'Approved',
        { createdAt: at(-2, 9), decidedBy: 'u9', decidedAt: at(-1, 10) }),
      res(11, 'u5', 'FTL-001', 2, 5, 8, 5, 17, 'Food processing demonstration, FT 210', 'Pending approval',
        { createdAt: at(0, 8) }),
      res(12, 'u3', 'FAL-004', 2, -3, 8, -2, 17, 'Plankton sampling, Aquatic Ecology', 'Returned',
        { createdAt: at(-6, 9), decidedBy: 'u9', decidedAt: at(-5, 9),
          release: { at: at(-3, 8, 10), by: 'u9', qty: 2, cond: 'Good', notes: '' },
          ret: { at: at(-2, 16, 30), by: 'u9', qty: 2, cond: 'Fair', notes: 'Net frame slightly bent; still usable.' } })
    ];
    reservations.forEach(function (r, i) { r.code = 'CLR-' + String(101 + i).padStart(4, '0'); });

    function note(userId, type, text, when, resId, read) {
      return { id: 'n' + Math.random().toString(36).slice(2, 8), userId: userId, type: type, text: text, at: when, resId: resId || '', read: !!read };
    }
    var notes = [
      note('u2', 'danger', 'Arduino Uno starter kit x3 was due yesterday at 5:00 PM. Please return it to the IT Laboratory.', at(0, 8), 'R3'),
      note('u1', 'warn', 'Laptop, Core i5 x1 is due tomorrow at 5:00 PM.', at(0, 8), 'R2'),
      note('u1', 'danger', 'Your request for Benchtop centrifuge was rejected. See the decision note.', at(-1, 13), 'R9'),
      note('u1', 'success', 'Your request for Compound microscope x2 was approved. Show the QR code at pickup.', at(-1, 11), 'R1', true),
      note('u4', 'info', 'Ana Dizon asks for your endorsement: Analytical balance x1.', at(0, 10), 'R5'),
      note('u6', 'info', 'New request awaiting approval: Raspberry Pi 4 Model B x2 (Mark Villanueva).', at(0, 9), 'R4'),
      note('u7', 'info', 'Request awaiting adviser endorsement: Analytical balance x1 (Ana Dizon).', at(0, 10), 'R5', true)
    ];

    function a(userId, when, action, target, detail) {
      return { id: 'a' + Math.random().toString(36).slice(2, 8), at: when, userId: userId, action: action, target: target, detail: detail };
    }
    var audit = [
      a('u6', at(-1, 9, 20), 'Equipment release', 'CLR-0102', 'Laptop, Core i5 x1 released to Ana Dizon'),
      a('u7', at(-1, 13), 'Reservation decision', 'CLR-0109', 'Rejected: specialized equipment, training not confirmed'),
      a('u9', at(-1, 10), 'Reservation decision', 'CLR-0110', 'Approved: Cast net x2'),
      a('u7', at(-1, 11), 'Reservation decision', 'CLR-0101', 'Approved: Compound microscope x2'),
      a('u4', at(-2, 16), 'Reservation decision', 'CLR-0109', 'Endorsed for laboratory approval'),
      a('u6', at(-5, 16, 50), 'Equipment return', 'CLR-0108', 'Digital multimeter x1 returned, condition Fair'),
      a('u9', at(-8, 16, 40), 'Equipment return', 'CLR-0107', 'Dissolved oxygen meter x2 returned, condition Good'),
      a('u6', at(-10, 10), 'Record change', 'ITL-005', 'Condition changed from Good to Fair')
    ];

    /* Violation points. Students only. Mark already has 2 points, so one more late return suspends him (see README). */
    function vio(id, userId, type, points, detail, when) {
      return { id: id, userId: userId, resId: '', code: '', type: type, points: points, detail: detail, at: when, by: 'u6', waived: false, waivedBy: '', waivedAt: '', waiveNote: '' };
    }
    var violations = [
      vio('v1', 'u2', 'Late return', 1, 'Earlier this term: equipment returned 1 day late', at(-30, 17)),
      vio('v2', 'u2', 'Late return', 1, 'Earlier this term: equipment returned 2 days late', at(-16, 17))
    ];

    return { labs: labs, equipment: equipment, users: users, reservations: reservations, notes: notes, audit: audit, violations: violations, codeSeq: 113, resSeq: 13 };
  }

  window.SAMPLE = { build: build };
})();
