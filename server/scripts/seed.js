const dotenv = require('dotenv');
dotenv.config();

const bcrypt = require('bcryptjs');
const { connectDB, getPool } = require('../config/db');

const seedData = async () => {
  await connectDB();
  const pool = getPool();

  console.log('Clearing existing MySQL data...');
  await pool.query('SET FOREIGN_KEY_CHECKS = 0');
  await pool.query('TRUNCATE TABLE transactions');
  await pool.query('TRUNCATE TABLE ration_plans');
  await pool.query('TRUNCATE TABLE milk_records');
  await pool.query('TRUNCATE TABLE vaccinations');
  await pool.query('TRUNCATE TABLE animals');
  await pool.query('TRUNCATE TABLE inventories');
  await pool.query('TRUNCATE TABLE users');
  await pool.query('SET FOREIGN_KEY_CHECKS = 1');

  console.log('Seeding demo farm owner...');
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('password123', salt);

  const [userRes] = await pool.query(
    'INSERT INTO users (name, farmName, email, password, phone, address) VALUES (?, ?, ?, ?, ?, ?)',
    [
      'Mohammad Rahman',
      'Green Meadows Dairy & Livestock Farm',
      'demo@farmhishab.com',
      hashedPassword,
      '+880 1712-345678',
      'Savar, Dhaka, Bangladesh',
    ]
  );
  const ownerId = userRes.insertId;
  console.log('Created user: demo@farmhishab.com / password123');

  console.log('Seeding feed inventory...');
  const feedsData = [
    ['Cracked Yellow Maize', 'Energy Grain', 450, 'kg', 42, 100, 89, 9.5, 13.0, 2.5, 0.05, 0.28, 'National Agro Feed Mill'],
    ['Soybean Meal (46% CP)', 'Protein Cake/Meal', 320, 'kg', 68, 100, 90, 46.0, 12.8, 6.0, 0.32, 0.65, 'City Feed Mills Ltd'],
    ['Wheat Bran (Chhoker)', 'Agro Byproduct', 180, 'kg', 38, 150, 88, 15.0, 10.5, 10.0, 0.14, 1.15, 'Bashundhara Flour Mills'],
    ['Mustard Oil Cake (Khol)', 'Protein Cake/Meal', 35, 'kg', 48, 80, 90, 34.0, 11.2, 8.5, 0.65, 1.0, 'Local Oil Press'],
    ['Fresh Napier Pakchong Grass', 'Green Forage', 1200, 'kg', 5, 300, 22, 10.5, 8.8, 28.0, 0.45, 0.25, 'Farm Own Forage Land Plot 2'],
    ['Alfalfa (Lucerne) Hay', 'Dry Roughage', 40, 'kg', 28, 100, 88, 18.0, 9.2, 26.0, 1.4, 0.28, 'Green Valley Fodder Corp'],
    ['Treated Rice Straw (Khor)', 'Dry Roughage', 800, 'kg', 8, 200, 90, 4.5, 6.8, 34.0, 0.35, 0.12, 'Local Harvest Collective'],
    ['Chelated Mineral Mixture + Vitamins', 'Mineral & Vitamin', 25, 'kg', 140, 20, 98, 0, 0, 0, 22.0, 12.0, 'Novartis Animal Health'],
  ];

  const feedIds = {};
  for (const f of feedsData) {
    const [res] = await pool.query(
      `INSERT INTO inventories (
        ownerId, name, category, stockQuantity, unit, costPerKg, minThreshold,
        dryMatter, crudeProtein, metabolizableEnergy, crudeFiber, calcium, phosphorus, supplier
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ownerId, ...f]
    );
    feedIds[f[0]] = res.insertId;
  }
  console.log(`Seeded ${feedsData.length} feed inventory items.`);

  console.log('Seeding livestock animals with vaccination & milk records...');
  const animalsData = [
    {
      tagId: 'COW-101', name: 'Sundori (Friesian Cross)', species: 'cow', breed: 'Holstein Friesian 75%',
      gender: 'female', ageMonths: 42, weight: 480, healthStatus: 'lactating', stage: 'milking',
      notes: 'Top milk producer in Shed 1. High responder to balanced ration.',
      milkBase: [9.5, 7.5],
      vaccines: [
        ['Foot and Mouth Disease (FMD)', -90, 14, 'Dr. Kabir (Upazila Vet)', 'Regular booster dose scheduled'],
        ['Anthrax Spore Vaccine', -150, 215, 'Dr. Kabir', 'Yearly prophylaxis'],
      ],
    },
    {
      tagId: 'COW-102', name: 'Lalita (Sahiwal)', species: 'cow', breed: 'Pure Sahiwal',
      gender: 'female', ageMonths: 36, weight: 410, healthStatus: 'lactating', stage: 'milking',
      notes: 'High butterfat content (4.6%), heat tolerant indigenous breed.',
      milkBase: [6.2, 5.0],
      vaccines: [
        ['Black Quarter (BQ)', -120, 8, 'Dr. Kabir', 'Monovalent BQ vaccine'],
      ],
    },
    {
      tagId: 'COW-103', name: 'Rani (Jersey Cross)', species: 'cow', breed: 'Jersey Cross 62.5%',
      gender: 'female', ageMonths: 28, weight: 380, healthStatus: 'lactating', stage: 'milking',
      notes: 'Second lactation cycle. Good feed conversion ratio.',
      milkBase: [7.0, 5.5],
      vaccines: [
        ['Hemorrhagic Septicemia (HS)', -80, 100, 'Dr. Kabir', ''],
      ],
    },
    {
      tagId: 'COW-104', name: 'Maya (Heifer)', species: 'cow', breed: 'Holstein Friesian Cross',
      gender: 'female', ageMonths: 18, weight: 290, healthStatus: 'pregnant', stage: 'heifer',
      notes: 'Confirmed pregnant by AI. Expected calving next year.',
      milkBase: null,
      vaccines: [
        ['Brucellosis (Strain 19)', -300, null, 'Dr. Kabir', 'Calfhood vaccination completed'],
      ],
    },
    {
      tagId: 'COW-105', name: 'Kallu (Breeding Bull)', species: 'cow', breed: 'Sahiwal Red',
      gender: 'male', ageMonths: 48, weight: 560, healthStatus: 'healthy', stage: 'bull',
      notes: 'Prime herd sire. Strong pedigree with high daughter milk indices.',
      milkBase: null,
      vaccines: [
        ['Foot and Mouth Disease (FMD)', -100, 80, 'Dr. Kabir', ''],
      ],
    },
    {
      tagId: 'GOAT-201', name: 'Kajoli (Black Bengal Doe)', species: 'goat', breed: 'Pure Black Bengal',
      gender: 'female', ageMonths: 20, weight: 24, healthStatus: 'healthy', stage: 'milking',
      notes: 'Fecundity: Gave birth to triplets in last kidding.',
      milkBase: [0.8, 0.6],
      vaccines: [
        ['PPR (Peste des Petits Ruminants)', -200, 165, 'Livestock Field Assistant', ''],
      ],
    },
    {
      tagId: 'GOAT-202', name: 'Sultan (Boer Buck)', species: 'goat', breed: 'Boer Cross',
      gender: 'male', ageMonths: 22, weight: 52, healthStatus: 'healthy', stage: 'bull',
      notes: 'Fast growing buck for meat breed improvement.',
      milkBase: null,
      vaccines: [
        ['PPR (Peste des Petits Ruminants)', -200, 165, 'Livestock Field Assistant', ''],
      ],
    },
  ];

  const daysOffset = (d) => new Date(Date.now() + d * 24 * 60 * 60 * 1000);

  for (const a of animalsData) {
    const [aRes] = await pool.query(
      `INSERT INTO animals (ownerId, tagId, name, species, breed, gender, ageMonths, weight, healthStatus, stage, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [ownerId, a.tagId, a.name, a.species, a.breed, a.gender, a.ageMonths, a.weight, a.healthStatus, a.stage, a.notes]
    );
    const animalId = aRes.insertId;

    for (const v of a.vaccines) {
      await pool.query(
        `INSERT INTO vaccinations (animalId, vaccineName, dateAdministered, nextDueDate, administeredBy, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [animalId, v[0], daysOffset(v[1]), v[2] !== null ? daysOffset(v[2]) : null, v[3], v[4]]
      );
    }

    if (a.milkBase) {
      const [baseM, baseE] = a.milkBase;
      for (let i = 0; i < 10; i++) {
        const morning = Number((baseM + (Math.random() * 1.2 - 0.6)).toFixed(1));
        const evening = Number((baseE + (Math.random() * 1.0 - 0.5)).toFixed(1));
        const total = Number((morning + evening).toFixed(1));
        const fat = Number((4.0 + (Math.random() * 0.4 - 0.2)).toFixed(2));
        await pool.query(
          `INSERT INTO milk_records (animalId, date, morningYield, eveningYield, totalYield, fatPercentage, notes)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [animalId, daysOffset(-i), morning, evening, total, fat, i === 0 ? 'Normal feeding appetite' : '']
        );
      }
    }
  }
  console.log(`Seeded ${animalsData.length} livestock animals.`);

  console.log('Seeding balanced ration plan...');
  const selectedIngredients = [
    { ingredient: feedIds['Fresh Napier Pakchong Grass'], name: 'Fresh Napier Pakchong Grass', category: 'Green Forage', quantityKg: 25, costPerKg: 5, subtotalCost: 125, dryMatterKg: 5.5, crudeProteinKg: 0.577, energyMJ: 48.4 },
    { ingredient: feedIds['Treated Rice Straw (Khor)'], name: 'Treated Rice Straw (Khor)', category: 'Dry Roughage', quantityKg: 3.5, costPerKg: 8, subtotalCost: 28, dryMatterKg: 3.15, crudeProteinKg: 0.141, energyMJ: 21.42 },
    { ingredient: feedIds['Cracked Yellow Maize'], name: 'Cracked Yellow Maize', category: 'Energy Grain', quantityKg: 3.0, costPerKg: 42, subtotalCost: 126, dryMatterKg: 2.67, crudeProteinKg: 0.253, energyMJ: 34.71 },
    { ingredient: feedIds['Soybean Meal (46% CP)'], name: 'Soybean Meal (46% CP)', category: 'Protein Cake/Meal', quantityKg: 1.8, costPerKg: 68, subtotalCost: 122.4, dryMatterKg: 1.62, crudeProteinKg: 0.745, energyMJ: 20.73 },
    { ingredient: feedIds['Wheat Bran (Chhoker)'], name: 'Wheat Bran (Chhoker)', category: 'Agro Byproduct', quantityKg: 1.5, costPerKg: 38, subtotalCost: 57, dryMatterKg: 1.32, crudeProteinKg: 0.198, energyMJ: 13.86 },
    { ingredient: feedIds['Chelated Mineral Mixture + Vitamins'], name: 'Chelated Mineral Mixture + Vitamins', category: 'Mineral & Vitamin', quantityKg: 0.12, costPerKg: 140, subtotalCost: 16.8, dryMatterKg: 0.117, crudeProteinKg: 0, energyMJ: 0 },
  ];

  const calculatedNutrition = {
    dryMatterIntakeKg: 14.38,
    crudeProteinKg: 1.91,
    crudeProteinPercentage: 13.31,
    metabolizableEnergyMJ: 139.12,
    energyDensityME: 9.67,
    requirementComparison: {
      requiredDMI: 14.68,
      requiredCPGrams: 1813,
      requiredCPPercentage: 12.35,
      requiredMEMJ: 135.2,
      dmiStatus: 'adequate',
      cpStatus: 'adequate',
      meStatus: 'adequate',
    },
  };

  await pool.query(
    `INSERT INTO ration_plans (ownerId, name, animalGroup, species, targetWeight, dailyMilkYield, milkFatPercentage, selectedIngredients, totalCost, calculatedNutrition, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      ownerId,
      'High Yield Dairy Herd Ration (15-18L Milk Target)',
      'High Yield Milking Herd',
      'cow',
      450,
      16,
      4.0,
      JSON.stringify(selectedIngredients),
      475.2,
      JSON.stringify(calculatedNutrition),
      'Well balanced daily TMR (Total Mixed Ration) for high producing dairy cows.',
    ]
  );

  console.log('Seeding transactions...');
  const txRows = [
    ['income', 'milk_sale', 4200, daysOffset(0), 'cash', 'INV-MS-2026-081', 'Sold 60 Liters fresh raw cow milk @ 70 BDT/L to local dairy depot'],
    ['income', 'milk_sale', 4060, daysOffset(-1), 'mobile_banking', 'INV-MS-2026-080', 'Sold 58 Liters morning and evening milk to sweetmeat store'],
    ['expense', 'feed_purchase', 14500, daysOffset(-2), 'bank_transfer', 'PO-FEED-4412', 'Purchased 250kg Yellow Maize & 100kg Soybean Meal from mill'],
    ['income', 'animal_sale', 65000, daysOffset(-4), 'bank_transfer', 'BULL-SALE-09', 'Sold 1 year old Sahiwal cross young bull at Gabtoli livestock haat'],
    ['expense', 'veterinary_service', 2200, daysOffset(-5), 'cash', 'VET-RX-319', 'Routine herd fertility examination and pregnancy diagnosis for heifers'],
    ['expense', 'labor_wages', 12000, daysOffset(-7), 'mobile_banking', 'PAYROLL-WK3', 'Weekly farm helper and milker wages for 2 staff members'],
    ['income', 'milk_sale', 4340, daysOffset(-3), 'cash', 'INV-MS-2026-079', 'Sold 62 Liters milk to Aarong Milk chilling center collection point'],
    ['expense', 'medicine_treatment', 1800, daysOffset(-8), 'cash', 'MED-INV-88', 'Purchased anthelmintic dewormers (Albendazole) and liver tonic'],
  ];

  for (const tx of txRows) {
    await pool.query(
      'INSERT INTO transactions (ownerId, type, category, amount, date, paymentMethod, reference, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [ownerId, ...tx]
    );
  }

  console.log('✅ MySQL Database seeding completed successfully!');
  process.exit(0);
};

seedData().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
