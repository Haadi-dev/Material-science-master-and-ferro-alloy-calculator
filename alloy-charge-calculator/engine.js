/*
 * ALLOY CHARGE CALCULATOR (HAAD) | ENGINE (JavaScript port of app.py)
 * Compositional control in melting and casting
 *
 * Holds the data (base metals, standard alloys, master alloys) and the
 * calculation engine. Used in two places:
 *   - by the Vercel serverless functions in /api (Node.js, via require)
 *   - by the web page directly, as a fallback when /api cannot be reached
 *     (for example when index.html is opened as a local file)
 *
 * Method: one mass balance per alloying element plus the total-mass balance,
 * solved simultaneously (Gaussian elimination); recovery % per master alloy.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AlloyEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ===================== DATA: base metals, standard alloys, master alloys ===================== */
const DATA = {
 "title": "Alloy Charge Calculator",
 "subtitle": "Compositional control in melting & casting",
 "elements": {
  "Al": "Aluminium",
  "Si": "Silicon",
  "Mg": "Magnesium",
  "Cu": "Copper",
  "Zn": "Zinc",
  "Mn": "Manganese",
  "Fe": "Iron",
  "Cr": "Chromium",
  "Ni": "Nickel",
  "Ti": "Titanium",
  "B": "Boron",
  "Sr": "Strontium",
  "Zr": "Zirconium",
  "Sn": "Tin",
  "Pb": "Lead",
  "P": "Phosphorus",
  "C": "Carbon",
  "Mo": "Molybdenum",
  "V": "Vanadium",
  "O": "Oxygen",
  "Ga": "Gallium",
  "Cd": "Cadmium",
  "Ca": "Calcium",
  "Others": "Other impurities"
 },
 "bases": {
  "Al": {
   "name": "Aluminium",
   "mp": "660 °C",
   "about": "Light, corrosion resistant. Alloyed with Si, Cu, Mg, Zn, Mn for castings and wrought products.",
   "grades": [
    [
     "99.99",
     "High purity (4N)"
    ],
    [
     "99.9",
     "Super purity"
    ],
    [
     "99.85",
     "P1085"
    ],
    [
     "99.7",
     "P1020 commercial ingot"
    ],
    [
     "99.5",
     "Commercial EC grade"
    ]
   ],
   "typical_imp": {
    "99.85": {
     "Fe": 0.1,
     "Si": 0.05
    },
    "99.7": {
     "Fe": 0.2,
     "Si": 0.1
    },
    "99.5": {
     "Fe": 0.3,
     "Si": 0.15
    },
    "99.9": {
     "Fe": 0.06,
     "Si": 0.04
    }
   }
  },
  "Cu": {
   "name": "Copper",
   "mp": "1085 °C",
   "about": "Excellent conductor. Base of brasses (Cu-Zn), bronzes (Cu-Sn, Cu-Al) and cupronickels.",
   "grades": [
    [
     "99.99",
     "OFE / OFHC"
    ],
    [
     "99.95",
     "Cathode grade A"
    ],
    [
     "99.9",
     "ETP copper"
    ]
   ],
   "typical_imp": {
    "99.9": {
     "O": 0.04
    },
    "99.95": {
     "O": 0.02
    }
   }
  },
  "Mg": {
   "name": "Magnesium",
   "mp": "650 °C",
   "about": "Lightest structural metal. Alloyed with Al, Zn, Mn (AZ, AM series). Melt under flux or protective gas.",
   "grades": [
    [
     "99.95",
     "High purity"
    ],
    [
     "99.9",
     "Standard ingot"
    ],
    [
     "99.8",
     "Commercial"
    ]
   ],
   "typical_imp": {
    "99.8": {
     "Fe": 0.04,
     "Si": 0.03,
     "Mn": 0.05
    },
    "99.9": {
     "Fe": 0.02,
     "Si": 0.02
    }
   }
  },
  "Zn": {
   "name": "Zinc",
   "mp": "420 °C",
   "about": "Low melting point, ideal for die casting (Zamak and ZA alloys with Al, Cu, Mg).",
   "grades": [
    [
     "99.995",
     "SHG (special high grade)"
    ],
    [
     "99.99",
     "High grade"
    ],
    [
     "99.95",
     "Prime western+"
    ]
   ],
   "typical_imp": {
    "99.99": {
     "Pb": 0.003,
     "Fe": 0.002,
     "Cd": 0.002
    }
   }
  },
  "Fe": {
   "name": "Iron (steel / cast iron)",
   "mp": "1538 °C",
   "about": "Base of steels and cast irons. Alloying is done with ferro-alloys (FeSi, FeMn, FeCr, FeMo ...).",
   "grades": [
    [
     "99.8",
     "Pure iron (Armco)"
    ],
    [
     "99.5",
     "Low-carbon steel scrap"
    ]
   ],
   "typical_imp": {
    "99.8": {
     "C": 0.02,
     "Mn": 0.05
    },
    "99.5": {
     "C": 0.08,
     "Mn": 0.3,
     "Si": 0.05
    }
   }
  }
 },
 "standards": {
  "Al": {
   "A356  (Al-7Si-0.35Mg + 0.03Sr + 0.2Ti, lab)": {
    "Si": 7.0,
    "Mg": 0.35,
    "Sr": 0.03,
    "Ti": 0.2
   },
   "A356 / LM25  (Al-7Si-0.35Mg, no Sr/Ti)": {
    "Si": 7.0,
    "Mg": 0.35
   },
   "A413 / LM6  (Al-12Si eutectic casting)": {
    "Si": 12.0
   },
   "A380  (Al-8.5Si-3.5Cu die casting)": {
    "Si": 8.5,
    "Cu": 3.5
   },
   "6061  (Al-Mg-Si wrought)": {
    "Mg": 1.0,
    "Si": 0.6,
    "Cu": 0.28,
    "Cr": 0.2
   },
   "2024  (Al-Cu-Mg aerospace)": {
    "Cu": 4.4,
    "Mg": 1.5,
    "Mn": 0.6
   },
   "7075  (Al-Zn-Mg-Cu high strength)": {
    "Zn": 5.6,
    "Mg": 2.5,
    "Cu": 1.6,
    "Cr": 0.23
   }
  },
  "Cu": {
   "Cartridge brass 70/30  (C26000)": {
    "Zn": 30.0
   },
   "Free-cutting brass  (C36000)": {
    "Zn": 35.5,
    "Pb": 3.0
   },
   "Tin bronze Cu-10Sn  (C90700)": {
    "Sn": 10.0
   },
   "Gunmetal 85-5-5-5  (LG2 / C83600)": {
    "Sn": 5.0,
    "Zn": 5.0,
    "Pb": 5.0
   },
   "Aluminium bronze  (C95500)": {
    "Al": 11.0,
    "Fe": 4.0,
    "Ni": 4.0
   },
   "Cupronickel 90/10  (C70600)": {
    "Ni": 10.0,
    "Fe": 1.5,
    "Mn": 0.8
   }
  },
  "Mg": {
   "AZ91D  (Mg-9Al-0.7Zn)": {
    "Al": 9.0,
    "Zn": 0.7,
    "Mn": 0.2
   },
   "AM60B  (Mg-6Al-0.3Mn)": {
    "Al": 6.0,
    "Mn": 0.3
   },
   "AZ31B  (Mg-3Al-1Zn)": {
    "Al": 3.0,
    "Zn": 1.0,
    "Mn": 0.3
   }
  },
  "Zn": {
   "Zamak 3  (Zn-4Al)": {
    "Al": 4.0,
    "Mg": 0.04
   },
   "Zamak 5  (Zn-4Al-1Cu)": {
    "Al": 4.0,
    "Cu": 1.0,
    "Mg": 0.05
   },
   "ZA-8": {
    "Al": 8.4,
    "Cu": 1.0,
    "Mg": 0.025
   },
   "ZA-27": {
    "Al": 27.0,
    "Cu": 2.2,
    "Mg": 0.015
   }
  },
  "Fe": {
   "AISI 1045 carbon steel": {
    "C": 0.45,
    "Si": 0.25,
    "Mn": 0.75
   },
   "AISI 4140 Cr-Mo steel": {
    "C": 0.4,
    "Si": 0.25,
    "Mn": 0.88,
    "Cr": 0.95,
    "Mo": 0.2
   },
   "AISI 304 stainless steel": {
    "C": 0.05,
    "Si": 0.5,
    "Mn": 1.5,
    "Cr": 18.5,
    "Ni": 9.0
   }
  }
 },
 "spec": {
  "A356  (Al-7Si-0.35Mg + 0.03Sr + 0.2Ti, lab)": {
   "Si": [
    6.5,
    7.5
   ],
   "Mg": [
    0.25,
    0.45
   ],
   "Ti": [
    0.0,
    0.2
   ]
  },
  "A356 / LM25  (Al-7Si-0.35Mg, no Sr/Ti)": {
   "Si": [
    6.5,
    7.5
   ],
   "Mg": [
    0.25,
    0.45
   ]
  }
 },
 "masters": {
  "Al": [
   {
    "name": "Pure Mg (99.9%)",
    "bal": "Mg",
    "c": {},
    "rec": 95,
    "pref": [],
    "note": "Plunge under the melt just before casting; Mg oxidises (~5% loss).",
    "full": {
     "Mg": 100.0
    }
   },
   {
    "name": "Al-25Mg  (75Al-25Mg)",
    "bal": "Al",
    "c": {
     "Mg": 25
    },
    "rec": 100.0,
    "pref": [
     "Mg"
    ],
    "note": "Safer than pure Mg: less burning and oxidation, easier to weigh accurately.",
    "full": {
     "Mg": 25,
     "Al": 75.0
    }
   },
   {
    "name": "Pure Zn (99.99%)",
    "bal": "Zn",
    "c": {},
    "rec": 98,
    "pref": [
     "Zn"
    ],
    "note": "Dissolves easily; small loss by fuming.",
    "full": {
     "Zn": 100.0
    }
   },
   {
    "name": "Pure Cu (99.9%)",
    "bal": "Cu",
    "c": {},
    "rec": 100.0,
    "pref": [],
    "note": "Dissolves slowly (Cu melts at 1085 °C); master alloy is faster.",
    "full": {
     "Cu": 100.0
    }
   },
   {
    "name": "Pure Si (99%)",
    "bal": "Si",
    "c": {
     "Fe": 0.4
    },
    "rec": 100.0,
    "pref": [],
    "note": "Cheap but dissolves slowly; needs a hot melt and stirring.",
    "full": {
     "Fe": 0.4,
     "Si": 99.6
    }
   },
   {
    "name": "Al-12Si",
    "bal": "Al",
    "c": {
     "Si": 12
    },
    "rec": 100.0,
    "pref": [],
    "note": "Eutectic master; melts easily but dilute.",
    "full": {
     "Si": 12,
     "Al": 88.0
    }
   },
   {
    "name": "Al-20Si",
    "bal": "Al",
    "c": {
     "Si": 20
    },
    "rec": 100.0,
    "pref": [],
    "note": "",
    "full": {
     "Si": 20,
     "Al": 80.0
    }
   },
   {
    "name": "Al-50Si  (50Al-50Si)",
    "bal": "Al",
    "c": {
     "Si": 50
    },
    "rec": 100.0,
    "pref": [
     "Si"
    ],
    "note": "Richest Al-Si master: little dilution, dissolves faster than pure Si.",
    "full": {
     "Si": 50,
     "Al": 50.0
    }
   },
   {
    "name": "Al-33Cu",
    "bal": "Al",
    "c": {
     "Cu": 33
    },
    "rec": 100.0,
    "pref": [],
    "note": "Eutectic Al-Cu master, low melting point.",
    "full": {
     "Cu": 33,
     "Al": 67.0
    }
   },
   {
    "name": "Al-50Cu",
    "bal": "Al",
    "c": {
     "Cu": 50
    },
    "rec": 100.0,
    "pref": [
     "Cu"
    ],
    "note": "Standard Cu hardener for aluminium.",
    "full": {
     "Cu": 50,
     "Al": 50.0
    }
   },
   {
    "name": "Al-10Mn",
    "bal": "Al",
    "c": {
     "Mn": 10
    },
    "rec": 100.0,
    "pref": [],
    "note": "",
    "full": {
     "Mn": 10,
     "Al": 90.0
    }
   },
   {
    "name": "Al-20Mn",
    "bal": "Al",
    "c": {
     "Mn": 20
    },
    "rec": 100.0,
    "pref": [
     "Mn"
    ],
    "note": "Standard Mn hardener.",
    "full": {
     "Mn": 20,
     "Al": 80.0
    }
   },
   {
    "name": "Al-10Cr",
    "bal": "Al",
    "c": {
     "Cr": 10
    },
    "rec": 100.0,
    "pref": [
     "Cr"
    ],
    "note": "Cr has a very high melting point, so always add it via a master.",
    "full": {
     "Cr": 10,
     "Al": 90.0
    }
   },
   {
    "name": "Al-10Fe",
    "bal": "Al",
    "c": {
     "Fe": 10
    },
    "rec": 100.0,
    "pref": [
     "Fe"
    ],
    "note": "",
    "full": {
     "Fe": 10,
     "Al": 90.0
    }
   },
   {
    "name": "Al-20Ni",
    "bal": "Al",
    "c": {
     "Ni": 20
    },
    "rec": 100.0,
    "pref": [
     "Ni"
    ],
    "note": "",
    "full": {
     "Ni": 20,
     "Al": 80.0
    }
   },
   {
    "name": "Al-10Ti",
    "bal": "Al",
    "c": {
     "Ti": 10
    },
    "rec": 100.0,
    "pref": [
     "Ti"
    ],
    "note": "Grain refiner: forms TiAl3 particles that act as heterogeneous nucleation sites, giving fine equiaxed Al grains instead of dendrites.",
    "full": {
     "Ti": 10,
     "Al": 90.0
    }
   },
   {
    "name": "Al-5Ti-1B  (grain refiner)",
    "bal": "Al",
    "c": {
     "Ti": 5,
     "B": 1
    },
    "rec": 100.0,
    "pref": [
     "B"
    ],
    "note": "Grain refiner: typically 0.1-0.2% of melt, added before pouring.",
    "full": {
     "Ti": 5,
     "B": 1,
     "Al": 94.0
    }
   },
   {
    "name": "Al-10Sr  (90Al-10Sr modifier)",
    "bal": "Al",
    "c": {
     "Sr": 10
    },
    "rec": 100.0,
    "pref": [
     "Sr"
    ],
    "note": "Modifier: changes eutectic Si from blade/needle shape to fine fibres, improving strength and ductility.",
    "full": {
     "Sr": 10,
     "Al": 90.0
    }
   },
   {
    "name": "Al-10Zr",
    "bal": "Al",
    "c": {
     "Zr": 10
    },
    "rec": 100.0,
    "pref": [
     "Zr"
    ],
    "note": "",
    "full": {
     "Zr": 10,
     "Al": 90.0
    }
   }
  ],
  "Cu": [
   {
    "name": "Pure Zn (99.99%)",
    "bal": "Zn",
    "c": {},
    "rec": 95,
    "pref": [
     "Zn"
    ],
    "note": "Add last at lowest temperature; Zn boils at 907 °C (fuming loss).",
    "full": {
     "Zn": 100.0
    }
   },
   {
    "name": "Pure Sn (99.9%)",
    "bal": "Sn",
    "c": {},
    "rec": 100.0,
    "pref": [
     "Sn"
    ],
    "note": "Low melting point, dissolves quickly.",
    "full": {
     "Sn": 100.0
    }
   },
   {
    "name": "Pure Pb (99.9%)",
    "bal": "Pb",
    "c": {},
    "rec": 98,
    "pref": [
     "Pb"
    ],
    "note": "Insoluble in solid Cu; stir well before pouring.",
    "full": {
     "Pb": 100.0
    }
   },
   {
    "name": "Pure Ni (99.9%)",
    "bal": "Ni",
    "c": {},
    "rec": 100.0,
    "pref": [],
    "note": "High melting point (1455 °C); add early in the melt.",
    "full": {
     "Ni": 100.0
    }
   },
   {
    "name": "Cu-30Ni",
    "bal": "Cu",
    "c": {
     "Ni": 30
    },
    "rec": 100.0,
    "pref": [
     "Ni"
    ],
    "note": "Dissolves faster than pure Ni.",
    "full": {
     "Ni": 30,
     "Cu": 70.0
    }
   },
   {
    "name": "Pure Al (99.7%)",
    "bal": "Al",
    "c": {},
    "rec": 98,
    "pref": [
     "Al"
    ],
    "note": "Reacts exothermically; add in small pieces.",
    "full": {
     "Al": 100.0
    }
   },
   {
    "name": "Cu-50Al",
    "bal": "Cu",
    "c": {
     "Al": 50
    },
    "rec": 100.0,
    "pref": [],
    "note": "Gentler Al addition, less dross.",
    "full": {
     "Al": 50,
     "Cu": 50.0
    }
   },
   {
    "name": "Cu-10Fe",
    "bal": "Cu",
    "c": {
     "Fe": 10
    },
    "rec": 100.0,
    "pref": [
     "Fe"
    ],
    "note": "Fe dissolves very slowly in Cu, so use a master.",
    "full": {
     "Fe": 10,
     "Cu": 90.0
    }
   },
   {
    "name": "Cu-30Mn",
    "bal": "Cu",
    "c": {
     "Mn": 30
    },
    "rec": 100.0,
    "pref": [
     "Mn"
    ],
    "note": "",
    "full": {
     "Mn": 30,
     "Cu": 70.0
    }
   },
   {
    "name": "Cu-15P  (deoxidiser)",
    "bal": "Cu",
    "c": {
     "P": 15
    },
    "rec": 90,
    "pref": [
     "P"
    ],
    "note": "Deoxidiser and P source.",
    "full": {
     "P": 15,
     "Cu": 85.0
    }
   },
   {
    "name": "Cu-10Cr",
    "bal": "Cu",
    "c": {
     "Cr": 10
    },
    "rec": 100.0,
    "pref": [
     "Cr"
    ],
    "note": "",
    "full": {
     "Cr": 10,
     "Cu": 90.0
    }
   },
   {
    "name": "Cu-10Si",
    "bal": "Cu",
    "c": {
     "Si": 10
    },
    "rec": 100.0,
    "pref": [
     "Si"
    ],
    "note": "",
    "full": {
     "Si": 10,
     "Cu": 90.0
    }
   }
  ],
  "Mg": [
   {
    "name": "Pure Al (99.7%)",
    "bal": "Al",
    "c": {},
    "rec": 100.0,
    "pref": [
     "Al"
    ],
    "note": "Main alloying addition for AZ/AM alloys.",
    "full": {
     "Al": 100.0
    }
   },
   {
    "name": "Pure Zn (99.99%)",
    "bal": "Zn",
    "c": {},
    "rec": 98,
    "pref": [
     "Zn"
    ],
    "note": "",
    "full": {
     "Zn": 100.0
    }
   },
   {
    "name": "Al-10Mn",
    "bal": "Al",
    "c": {
     "Mn": 10
    },
    "rec": 85,
    "pref": [
     "Mn"
    ],
    "note": "Mn controls iron (corrosion); also adds Al (accounted for).",
    "full": {
     "Mn": 10,
     "Al": 90.0
    }
   },
   {
    "name": "Mg-33Zr",
    "bal": "Mg",
    "c": {
     "Zr": 33
    },
    "rec": 80,
    "pref": [
     "Zr"
    ],
    "note": "Grain refiner for Al-free Mg alloys.",
    "full": {
     "Zr": 33,
     "Mg": 67.0
    }
   },
   {
    "name": "Mg-30Ca",
    "bal": "Mg",
    "c": {
     "Ca": 30
    },
    "rec": 85,
    "pref": [
     "Ca"
    ],
    "note": "",
    "full": {
     "Ca": 30,
     "Mg": 70.0
    }
   }
  ],
  "Zn": [
   {
    "name": "Pure Al (99.7%)",
    "bal": "Al",
    "c": {},
    "rec": 100.0,
    "pref": [
     "Al"
    ],
    "note": "Main addition for Zamak / ZA alloys.",
    "full": {
     "Al": 100.0
    }
   },
   {
    "name": "Pure Cu (99.9%)",
    "bal": "Cu",
    "c": {},
    "rec": 100.0,
    "pref": [],
    "note": "Dissolves slowly in a low-temperature zinc melt.",
    "full": {
     "Cu": 100.0
    }
   },
   {
    "name": "Al-50Cu",
    "bal": "Al",
    "c": {
     "Cu": 50
    },
    "rec": 100.0,
    "pref": [
     "Cu"
    ],
    "note": "Dissolves easily; also adds Al (accounted for).",
    "full": {
     "Cu": 50,
     "Al": 50.0
    }
   },
   {
    "name": "Pure Mg (99.9%)",
    "bal": "Mg",
    "c": {},
    "rec": 90,
    "pref": [],
    "note": "Very small amounts; hard to dose accurately.",
    "full": {
     "Mg": 100.0
    }
   },
   {
    "name": "Al-10Mg",
    "bal": "Al",
    "c": {
     "Mg": 10
    },
    "rec": 95,
    "pref": [
     "Mg"
    ],
    "note": "Easier to dose the tiny Mg addition accurately.",
    "full": {
     "Mg": 10,
     "Al": 90.0
    }
   }
  ],
  "Fe": [
   {
    "name": "FeSi75  (ferrosilicon)",
    "bal": "Fe",
    "c": {
     "Si": 75,
     "Al": 1,
     "C": 0.1
    },
    "rec": 90,
    "pref": [
     "Si"
    ],
    "note": "Si source and deoxidiser.",
    "full": {
     "Si": 75,
     "Al": 1,
     "C": 0.1,
     "Fe": 23.900000000000006
    }
   },
   {
    "name": "HC FeMn  (high-C ferromanganese)",
    "bal": "Fe",
    "c": {
     "Mn": 76,
     "C": 7,
     "Si": 1
    },
    "rec": 95,
    "pref": [],
    "note": "Cheapest Mn, but adds carbon.",
    "full": {
     "Mn": 76,
     "C": 7,
     "Si": 1,
     "Fe": 16.0
    }
   },
   {
    "name": "LC FeMn  (low-C ferromanganese)",
    "bal": "Fe",
    "c": {
     "Mn": 82,
     "C": 0.4,
     "Si": 1
    },
    "rec": 95,
    "pref": [
     "Mn"
    ],
    "note": "",
    "full": {
     "Mn": 82,
     "C": 0.4,
     "Si": 1,
     "Fe": 16.599999999999994
    }
   },
   {
    "name": "HC FeCr  (high-C ferrochrome)",
    "bal": "Fe",
    "c": {
     "Cr": 65,
     "C": 7,
     "Si": 1.5
    },
    "rec": 95,
    "pref": [],
    "note": "Adds a lot of carbon.",
    "full": {
     "Cr": 65,
     "C": 7,
     "Si": 1.5,
     "Fe": 26.5
    }
   },
   {
    "name": "LC FeCr  (low-C ferrochrome)",
    "bal": "Fe",
    "c": {
     "Cr": 70,
     "C": 0.05,
     "Si": 1
    },
    "rec": 95,
    "pref": [
     "Cr"
    ],
    "note": "",
    "full": {
     "Cr": 70,
     "C": 0.05,
     "Si": 1,
     "Fe": 28.950000000000003
    }
   },
   {
    "name": "FeMo  (ferromolybdenum)",
    "bal": "Fe",
    "c": {
     "Mo": 65,
     "C": 0.1,
     "Si": 1
    },
    "rec": 98,
    "pref": [
     "Mo"
    ],
    "note": "",
    "full": {
     "Mo": 65,
     "C": 0.1,
     "Si": 1,
     "Fe": 33.900000000000006
    }
   },
   {
    "name": "FeV80  (ferrovanadium)",
    "bal": "Fe",
    "c": {
     "V": 80,
     "Al": 1.5,
     "Si": 1.5,
     "C": 0.2
    },
    "rec": 90,
    "pref": [
     "V"
    ],
    "note": "",
    "full": {
     "V": 80,
     "Al": 1.5,
     "Si": 1.5,
     "C": 0.2,
     "Fe": 16.799999999999997
    }
   },
   {
    "name": "FeNi30  (ferronickel)",
    "bal": "Fe",
    "c": {
     "Ni": 30,
     "C": 0.03
    },
    "rec": 100.0,
    "pref": [],
    "note": "",
    "full": {
     "Ni": 30,
     "C": 0.03,
     "Fe": 69.97
    }
   },
   {
    "name": "Pure Ni (99.9%)",
    "bal": "Ni",
    "c": {},
    "rec": 100.0,
    "pref": [
     "Ni"
    ],
    "note": "",
    "full": {
     "Ni": 100.0
    }
   },
   {
    "name": "Graphite carburiser",
    "bal": "C",
    "c": {},
    "rec": 90,
    "pref": [
     "C"
    ],
    "note": "Raises carbon.",
    "full": {
     "C": 100.0
    }
   }
  ]
 },
 "tips": {
  "Al": [
   "Degas the melt (e.g. with argon or a degassing tablet) before pouring.",
   "Add Mg last, just before casting, to reduce oxidation loss."
  ],
  "Cu": [
   "Deoxidise with Cu-15P (about 0.02-0.04% P) just before pouring.",
   "Cover the melt with charcoal to limit oxidation and zinc fuming."
  ],
  "Mg": [
   "Melt under a protective flux or gas cover; molten Mg can ignite in air.",
   "Use dry, preheated tools and charge materials; moisture is dangerous with Mg."
  ],
  "Zn": [
   "Keep the melt below about 450 °C to limit dross and iron pick-up from the pot."
  ],
  "Fe": [
   "Add deoxidisers (FeSi, FeMn) before easily oxidised elements.",
   "Take a sample after additions and trim if needed."
  ]
 },
 "al_si_notes": [
  "Si forms a eutectic with Al and lowers the melting temperature, giving good fluidity for casting.",
  "Unmodified eutectic Si grows as coarse blades/needles. Their sharp ends concentrate stress, so strength and ductility drop.",
  "Modification: Na, Sr (or Sb) change the Si morphology from blade-like to fine fibrous.",
  "Na has a high vapour pressure and is very reactive, so Sr is preferred and is added as a master alloy (Al-10Sr), about 0.02-0.03 % Sr.",
  "Al solidifies as dendrites. Fine equiaxed grains are better (more uniform properties, less hot tearing).",
  "Grain refinement: Ti (Al-10Ti or Al-5Ti-1B) forms TiAl3, which provides heterogeneous nucleation sites for Al.",
  "Mg (0.25-0.45 %) forms Mg2Si, which allows heat treatment (T6) for higher strength. It is added as Al-25Mg to limit burning loss."
 ]
};

/* ===================== CALCULATION ENGINE (port of app.py) ===================== */
const g = v => String(+Number(v).toPrecision(6));            // like Python {:g}
const g4 = v => String(+Number(v).toPrecision(4));           // like Python {:.4g}
const fx = (v, d) => Number(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const pad = (s, n) => String(s).padEnd(n), lpad = (s, n) => String(s).padStart(n);
const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

function fullComposition(m) {
  const c = { ...m.c };
  c[m.bal] = (c[m.bal] || 0) + Math.max(0, 100 - sum(m.c));
  return c;
}
function primaryElement(m, base) {
  const c = fullComposition(m); let best = null;
  for (const e in c) if (e !== base && (best === null || c[e] > c[best])) best = e;
  return best;
}
function recoveredFractions(m, base) {
  const r = (m.rec ?? 100) / 100, o = {}, c = fullComposition(m);
  for (const e in c) o[e] = c[e] / 100 * (e === base ? 1 : r);
  return o;
}
function gaussSolve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    if (Math.abs(M[p][c]) < 1e-12) return null;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = 0; r < n; r++) if (r !== c) {
      const k = M[r][c] / M[c][c];
      for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j];
    }
  }
  return M.map((r, i) => r[n] / r[i]);
}
function baseComposition(base, purity, imp) {
  const c = { [base]: purity }; let s = 0;
  for (const e in imp) if (imp[e] > 0) { c[e] = imp[e]; s += imp[e]; }
  const o = 100 - purity - s;
  if (o > 1e-9) c.Others = o;
  return c;
}

function calculateCharge(base, purity, imp, targets, masters, W) {
  const EN = DATA.elements, res = { ok: false, errors: [], warnings: [], charge: [], final: {}, melt_mass: W };
  const E = res.errors, Wn = res.warnings;
  if (!(purity > 0 && purity <= 100)) E.push('Base metal purity must be between 0 and 100 %.');
  const isum = Object.values(imp).filter(v => v > 0).reduce((a, b) => a + b, 0);
  if (isum > 100 - purity + 1e-9) E.push(`Listed impurities (${g4(isum)} %) exceed 100 − purity (${g4(100 - purity)} %).`);
  if (W <= 0) E.push('Melt mass must be greater than zero.');
  const ts = sum(targets);
  if (ts >= 100) E.push(`Alloying elements add up to ${g4(ts)} %; they must be below 100 %.`);
  if (base in targets) E.push(`${base} is the base metal (balance), so remove it from the target list.`);
  if (E.length) return res;

  const bc = baseComposition(base, purity, imp), bf = {};
  for (const e in bc) bf[e] = bc[e] / 100;
  const act = {};
  for (const e in targets) if (targets[e] > 0) act[e] = targets[e];

  // assign one master alloy to control each target element
  const cands = {};
  for (const e in act) cands[e] = masters.map((m, j) => (fullComposition(m)[e] || 0) > 0 ? j : -1).filter(j => j >= 0);
  const assign = {}, used = {};
  for (const e of Object.keys(act).sort((a, b) => cands[a].length - cands[b].length)) {
    const opts = cands[e].filter(j => !(j in used));
    if (!opts.length) {
      if (!cands[e].length) {
        const hint = (e in bf) ? ` If ${e} only comes from the base metal as an impurity, remove it from the target list.` : '';
        E.push(`No selected master alloy contains ${EN[e] || e} (${e}). Select one in Step 3 (or use 'Suggest master alloys').${hint}`);
      } else {
        E.push(`${e} needs its own master alloy: ${cands[e].map(j => `${masters[j].name} (used for ${used[j]})`).join(', ')}. Add another master alloy that contains ${e}.`);
      }
      continue;
    }
    opts.sort((a, b) => ((primaryElement(masters[a], base) !== e) - (primaryElement(masters[b], base) !== e))
      || (fullComposition(masters[b])[e] - fullComposition(masters[a])[e]));
    assign[e] = opts[0]; used[opts[0]] = e;
  }
  if (E.length) return res;
  masters.forEach((m, j) => { if (!(j in used)) Wn.push(`${m.name} is not needed for any target element, so it was not used (0 g).`); });

  // build and solve the mass-balance equations
  const els = Object.keys(assign), js = els.map(e => assign[e]), rf = {}, yl = {};
  js.forEach(j => { rf[j] = recoveredFractions(masters[j], base); yl[j] = sum(rf[j]); });
  const A = els.map(e => [bf[e] || 0, ...js.map(j => rf[j][e] || 0)]), b = els.map(e => W * act[e] / 100);
  A.push([1, ...js.map(j => yl[j])]); b.push(W);
  let sol = gaussSolve(A, b);
  if (!sol) { E.push('These targets cannot be reached with this combination of master alloys. Try different master alloys.'); return res; }
  sol = sol.map(v => Math.abs(v) < 1e-6 ? 0 : v);
  const mB = sol[0], mj = {};
  js.forEach((j, i) => mj[j] = sol[i + 1]);

  for (const e of els) {
    const j = assign[e];
    if (mj[j] < -1e-6) E.push(`Too much ${e}: the base metal and the other master alloys already give more than the ${g4(act[e])} % ${e} required. Use a higher-purity base metal or master alloys that contain less ${e}.`);
  }
  if (mB < -1e-6) {
    const big = js.reduce((a, j) => mj[j] > mj[a] ? j : a, js[0]);
    E.push(`The target is too rich for the selected master alloys: together they would have to be more than the whole melt, leaving no room for base metal. Replace ${masters[big].name} with a richer master alloy or a pure element (try 'Suggest master alloys').`);
  }
  if (E.length) return res;

  // final composition check (forward calculation)
  const me = {};
  for (const e in bf) me[e] = mB * bf[e];
  js.forEach(j => { for (const e in rf[j]) me[e] = (me[e] || 0) + mj[j] * rf[j][e]; });
  const fin = {};
  for (const e in me) if (me[e] > 1e-12) fin[e] = me[e] / W * 100;
  const total = mB + js.reduce((a, j) => a + mj[j], 0);

  res.charge.push({ material: `${DATA.bases[base].name.split(' (')[0]} base metal (${g(purity)} % pure)`, grams: mB, supplies: `${base} (balance)` });
  for (const e of els) {
    const j = assign[e];
    if (mj[j] < 0.005) { Wn.push(`${masters[j].name} comes out at 0 g: the ${e} target is already met by the base metal or other additions, so you can leave it out.`); continue; }
    res.charge.push({ material: masters[j].name, grams: mj[j], supplies: e, rec: masters[j].rec ?? 100 });
    const sh = total ? mj[j] / total * 100 : 0;
    if (sh > 40) Wn.push(`${masters[j].name} is ${Math.round(sh)} % of the charge. A richer master alloy would leave more room for base metal and dissolve faster.`);
  }
  const asn = {};
  for (const e of els) asn[e] = masters[assign[e]].name;
  Object.assign(res, { ok: true, final: fin, total_charge: total, base_grams: mB, loss: total - W, targets: { ...act }, assign: asn });
  return res;
}

function suggestMasters(base, targets) {
  const lib = DATA.masters[base], picks = [], chosen = new Set();
  const items = Object.entries(targets).sort((a, b) => (a[0] !== 'B') - (b[0] !== 'B'));  // B first so Al-5Ti-1B is taken by B
  for (const [e, t] of items) {
    if (t <= 0 || e === base) continue;
    const cand = lib.filter(m => (fullComposition(m)[e] || 0) > 0 && !chosen.has(m.name));
    if (!cand.length) { picks.push([null, e, `No master alloy for ${e} in the library. Add a custom master alloy in Step 3.`]); continue; }
    const need = m => t / (fullComposition(m)[e] * (m.rec ?? 100) / 100);   // rough share of the melt
    const good = cand.filter(m => need(m) < 0.6), pref = good.filter(m => (m.pref || []).includes(e));
    const pick = (pref.length ? pref : [...(good.length ? good : cand)].sort((a, b) => fullComposition(b)[e] - fullComposition(a)[e]))[0];
    chosen.add(pick.name);
    let reason = `Contains ${g(fullComposition(pick)[e])} % ${e}; about ${(need(pick) * 1000).toFixed(1)} g per kg of melt.`;
    if (pick.note) reason += ' ' + pick.note;
    picks.push([pick.name, e, reason]);
  }
  const tips = [...(DATA.tips[base] || [])];
  if (base === 'Al') {
    if ((targets.Si || 0) >= 5 && !('Sr' in targets)) tips.unshift('Al-Si casting alloy: consider adding Sr (about 0.02-0.03 %) via Al-10Sr to modify the eutectic silicon from blades to fibres.');
    if (!('Ti' in targets) && !('B' in targets)) tips.unshift('For castings, consider Al-5Ti-1B grain refiner (about 0.1-0.2 % of the melt).');
  }
  return [picks, tips];
}

/* ===================== REPORT (plain text, for Copy / Download) ===================== */
function formatNow(now) {
  if (typeof now === 'string' && now.trim()) return now.trim().slice(0, 40);   // the browser's local time
  const d = new Date(), MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  return `${String(d.getDate()).padStart(2, '0')} ${MON[d.getMonth()]} ${d.getFullYear()}, ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
function makeReport(base, purity, imp, r, preset, cast, now) {
  const sp = DATA.spec[preset] || {}, line = '-'.repeat(68);
  const L = ['='.repeat(68), `  ${DATA.title.toUpperCase()}  |  ${DATA.subtitle}`, '='.repeat(68), `Date        : ${formatNow(now)}`,
    `Base metal  : ${DATA.bases[base].name} (${base}), ${g(purity)} % pure` + (Object.keys(imp).length ? '; impurities ' + Object.entries(imp).map(([e, v]) => `${e} ${g(v)}%`).join(', ') : ''),
    'Target      : ' + Object.entries(r.targets).map(([e, v]) => `${e} ${g(v)}%`).join(', ') + `, ${base} balance`];
  if (preset) L.push(`Standard    : ${preset}`);
  if (cast) L.push(`Casting     : ${g(cast[0])} g + ${g(cast[1])} % allowance`);
  L.push(`Melt mass   : ${fx(r.melt_mass, 1)} g`, '', pad('Material', 38) + lpad('Weight (g)', 12) + lpad('% charge', 10) + '  Adds', line);
  for (const c of r.charge) L.push(pad(c.material.slice(0, 38), 38) + lpad(fx(c.grams, 2), 12) + lpad((c.grams / r.total_charge * 100).toFixed(2), 10) + '  ' + c.supplies);
  L.push(line, pad('TOTAL CHARGE', 38) + lpad(fx(r.total_charge, 2), 12) + lpad('100.00', 10));
  if (r.loss > 0.005) L.push(`(Charge is ${r.loss.toFixed(2)} g more than the melt to cover melting losses.)`);
  L.push('', 'COMPOSITION CHECK (wt %)', pad('Element', 12) + lpad('Target', 10) + lpad('Achieved', 12) + '   Spec range', '-'.repeat(50));
  const ent = Object.entries(r.final).sort((x, y) => ((x[0] === 'Others') - (y[0] === 'Others')) || ((x[0] !== base) - (y[0] !== base))
    || ((!(x[0] in r.targets)) - (!(y[0] in r.targets))) || (y[1] - x[1]));
  for (const [e, v] of ent) {
    const tg = e === base ? 'bal.' : (e in r.targets ? r.targets[e].toFixed(3) : '-'), rg = sp[e];
    L.push(pad(e, 12) + lpad(tg, 10) + lpad(v.toFixed(4), 12) + (rg ? `   ${g(rg[0])} - ${g(rg[1])}  ${(rg[0] - 1e-9 <= v && v <= rg[1] + 1e-9) ? 'OK' : 'OUT'}` : ''));
  }
  if (r.warnings.length) L.push('', 'NOTES', ...r.warnings.map(w => ` - ${w}`));
  L.push('', 'Method: mass balance for each alloying element plus total mass, solved simultaneously;',
    'recovery % of each master alloy is applied to its alloying elements.');
  return L.join('\n');
}

/* ===================== API HANDLERS (same as the Flask routes) ===================== */
const num = (x, d = null) => { const v = parseFloat(String(x).replace(',', '.').trim()); return isFinite(v) ? v : d; };
const cleanComp = d => { const o = {}; for (const [e, v] of Object.entries(d || {})) { const k = String(e).trim(), x = num(v); if (k && x !== null) o[k] = (o[k] || 0) + x; } return o; };

function handleData() { return DATA; }

function handleSuggest(d) {
  d = d || {};
  if (!(d.base in DATA.bases)) return { error: 'Unknown base metal.' };
  const [p, t] = suggestMasters(d.base, cleanComp(d.targets));
  return { picks: p.map(([name, element, reason]) => ({ name, element, reason })), tips: t };
}

function handleCalculate(d) {
  d = d || {};
  const base = d.base;
  if (!(base in DATA.bases)) return { ok: false, errors: ['Unknown base metal.'] };
  const ms = [];
  for (const m of (Array.isArray(d.masters) ? d.masters : [])) {
    if (!m || m.name == null || m.bal == null) return { ok: false, errors: ['A master alloy entry is incomplete.'] };
    ms.push({ name: String(m.name), bal: String(m.bal), c: cleanComp(m.c), rec: num(m.rec) ?? 100, pref: m.pref || [], note: m.note || '' });
  }
  if (!ms.length) return { ok: false, errors: ["Select at least one master alloy (or use 'Suggest master alloys')."] };
  let cast = null, melt = 1000;
  if (d.melt_mode === 'custom') {
    const w = num(d.casting_weight) ?? 0, a = num(d.allowance) ?? 0;
    if (w <= 0 || a < 0) return { ok: false, errors: ['Enter a casting weight above 0 g and an allowance of 0 % or more.'] };
    melt = w * (1 + a / 100); cast = [w, a];
  }
  const imp = cleanComp(d.impurities), purity = num(d.purity) ?? 0;
  const r = calculateCharge(base, purity, imp, cleanComp(d.targets), ms, melt);
  if (!r.ok) return { ok: false, errors: r.errors };
  const preset = d.preset || '';
  r.report = makeReport(base, purity, imp, r, preset, cast, d.now);
  r.spec = DATA.spec[preset] || {};
  return r;
}

return { DATA, fullComposition, calculateCharge, suggestMasters, makeReport, handleData, handleSuggest, handleCalculate };
});
