const mongoose = require('mongoose');
const dotenv = require('dotenv');
dotenv.config();

const User = require('../models/User');
const Animal = require('../models/Animal');
const Inventory = require('../models/Inventory');
const RationPlan = require('../models/RationPlan');
const Transaction = require('../models/Transaction');

const seedData = async () => {
  const uri = process.env.MONGO_URI || 'mongodb://localhost:27017/farmhishab';
  console.log(`Connecting to MongoDB at: ${uri}`);
  await mongoose.connect(uri);

  console.log('Clearing existing data...');
  await User.deleteMany({});
  await Animal.deleteMany({});
  await Inventory.deleteMany({});
  await RationPlan.deleteMany({});
  await Transaction.deleteMany({});

  console.log('Seeding demo farm owner...');
  const demoUser = await User.create({
    name: 'Mohammad Rahman',
    farmName: 'Green Meadows Dairy & Livestock Farm',
    email: 'demo@farmhishab.com',
    password: 'password123',
    phone: '+880 1712-345678',
    address: 'Savar, Dhaka, Bangladesh',
  });

  console.log(`Created user: ${demoUser.email} / password123`);

  console.log('Seeding feed inventory...');
  const feeds = await Inventory.insertMany([
    {
      owner: demoUser._id,
      name: 'Cracked Yellow Maize',
      category: 'Energy Grain',
      stockQuantity: 450,
      unit: 'kg',
      costPerKg: 42,
      minThreshold: 100,
      nutritionalValues: {
        dryMatter: 89,
        crudeProtein: 9.5,
        metabolizableEnergy: 13.0,
        crudeFiber: 2.5,
        calcium: 0.05,
        phosphorus: 0.28,
      },
      supplier: 'National Agro Feed Mill',
    },
    {
      owner: demoUser._id,
      name: 'Soybean Meal (46% CP)',
      category: 'Protein Cake/Meal',
      stockQuantity: 320,
      unit: 'kg',
      costPerKg: 68,
      minThreshold: 100,
      nutritionalValues: {
        dryMatter: 90,
        crudeProtein: 46.0,
        metabolizableEnergy: 12.8,
        crudeFiber: 6.0,
        calcium: 0.32,
        phosphorus: 0.65,
      },
      supplier: 'City Feed Mills Ltd',
    },
    {
      owner: demoUser._id,
      name: 'Wheat Bran (Chhoker)',
      category: 'Agro Byproduct',
      stockQuantity: 180,
      unit: 'kg',
      costPerKg: 38,
      minThreshold: 150,
      nutritionalValues: {
        dryMatter: 88,
        crudeProtein: 15.0,
        metabolizableEnergy: 10.5,
        crudeFiber: 10.0,
        calcium: 0.14,
        phosphorus: 1.15,
      },
      supplier: 'Bashundhara Flour Mills',
    },
    {
      owner: demoUser._id,
      name: 'Mustard Oil Cake (Khol)',
      category: 'Protein Cake/Meal',
      stockQuantity: 35, // Trigger low stock alert!
      unit: 'kg',
      costPerKg: 48,
      minThreshold: 80,
      nutritionalValues: {
        dryMatter: 90,
        crudeProtein: 34.0,
        metabolizableEnergy: 11.2,
        crudeFiber: 8.5,
        calcium: 0.65,
        phosphorus: 1.0,
      },
      supplier: 'Local Oil Press',
    },
    {
      owner: demoUser._id,
      name: 'Fresh Napier Pakchong Grass',
      category: 'Green Forage',
      stockQuantity: 1200,
      unit: 'kg',
      costPerKg: 5,
      minThreshold: 300,
      nutritionalValues: {
        dryMatter: 22,
        crudeProtein: 10.5,
        metabolizableEnergy: 8.8,
        crudeFiber: 28.0,
        calcium: 0.45,
        phosphorus: 0.25,
      },
      supplier: 'Farm Own Forage Land Plot 2',
    },
    {
      owner: demoUser._id,
      name: 'Alfalfa (Lucerne) Hay',
      category: 'Dry Roughage',
      stockQuantity: 40, // Trigger low stock alert!
      unit: 'kg',
      costPerKg: 28,
      minThreshold: 100,
      nutritionalValues: {
        dryMatter: 88,
        crudeProtein: 18.0,
        metabolizableEnergy: 9.2,
        crudeFiber: 26.0,
        calcium: 1.4,
        phosphorus: 0.28,
      },
      supplier: 'Green Valley Fodder Corp',
    },
    {
      owner: demoUser._id,
      name: 'Treated Rice Straw (Khor)',
      category: 'Dry Roughage',
      stockQuantity: 800,
      unit: 'kg',
      costPerKg: 8,
      minThreshold: 200,
      nutritionalValues: {
        dryMatter: 90,
        crudeProtein: 4.5,
        metabolizableEnergy: 6.8,
        crudeFiber: 34.0,
        calcium: 0.35,
        phosphorus: 0.12,
      },
      supplier: 'Local Harvest Collective',
    },
    {
      owner: demoUser._id,
      name: 'Chelated Mineral Mixture + Vitamins',
      category: 'Mineral & Vitamin',
      stockQuantity: 25,
      unit: 'kg',
      costPerKg: 140,
      minThreshold: 20,
      nutritionalValues: {
        dryMatter: 98,
        crudeProtein: 0,
        metabolizableEnergy: 0,
        crudeFiber: 0,
        calcium: 22.0,
        phosphorus: 12.0,
      },
      supplier: 'Novartis Animal Health',
    },
  ]);

  console.log(`Seeded ${feeds.length} feed inventory items.`);

  console.log('Seeding livestock animals with vaccination & milk records...');

  // Helper to generate last 10 days milk records
  const generateMilkLogs = (baseMorning, baseEvening) => {
    const logs = [];
    const now = new Date();
    for (let i = 0; i < 10; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const morning = Number((baseMorning + (Math.random() * 1.2 - 0.6)).toFixed(1));
      const evening = Number((baseEvening + (Math.random() * 1.0 - 0.5)).toFixed(1));
      logs.push({
        date: d,
        morningYield: morning,
        eveningYield: evening,
        totalYield: Number((morning + evening).toFixed(1)),
        fatPercentage: Number((4.0 + (Math.random() * 0.4 - 0.2)).toFixed(2)),
        notes: i === 0 ? 'Normal feeding appetite' : '',
      });
    }
    return logs;
  };

  const animals = await Animal.insertMany([
    {
      owner: demoUser._id,
      tagId: 'COW-101',
      name: 'Sundori (Friesian Cross)',
      species: 'cow',
      breed: 'Holstein Friesian 75%',
      gender: 'female',
      ageMonths: 42,
      weight: 480,
      healthStatus: 'lactating',
      stage: 'milking',
      vaccinationHistory: [
        {
          vaccineName: 'Foot and Mouth Disease (FMD)',
          dateAdministered: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // Due in 14 days!
          administeredBy: 'Dr. Kabir (Upazila Vet)',
          notes: 'Regular booster dose scheduled',
        },
        {
          vaccineName: 'Anthrax Spore Vaccine',
          dateAdministered: new Date(Date.now() - 150 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 215 * 24 * 60 * 60 * 1000),
          administeredBy: 'Dr. Kabir',
          notes: 'Yearly prophylaxis',
        },
      ],
      milkProduction: generateMilkLogs(9.5, 7.5),
      notes: 'Top milk producer in Shed 1. High responder to balanced ration.',
    },
    {
      owner: demoUser._id,
      tagId: 'COW-102',
      name: 'Lalita (Sahiwal)',
      species: 'cow',
      breed: 'Pure Sahiwal',
      gender: 'female',
      ageMonths: 36,
      weight: 410,
      healthStatus: 'lactating',
      stage: 'milking',
      vaccinationHistory: [
        {
          vaccineName: 'Black Quarter (BQ)',
          dateAdministered: new Date(Date.now() - 120 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000), // Due in 8 days!
          administeredBy: 'Dr. Kabir',
          notes: 'Monovalent BQ vaccine',
        },
      ],
      milkProduction: generateMilkLogs(6.2, 5.0),
      notes: 'High butterfat content (4.6%), heat tolerant indigenous breed.',
    },
    {
      owner: demoUser._id,
      tagId: 'COW-103',
      name: 'Rani (Jersey Cross)',
      species: 'cow',
      breed: 'Jersey Cross 62.5%',
      gender: 'female',
      ageMonths: 28,
      weight: 380,
      healthStatus: 'lactating',
      stage: 'milking',
      vaccinationHistory: [
        {
          vaccineName: 'Hemorrhagic Septicemia (HS)',
          dateAdministered: new Date(Date.now() - 80 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 100 * 24 * 60 * 60 * 1000),
          administeredBy: 'Dr. Kabir',
        },
      ],
      milkProduction: generateMilkLogs(7.0, 5.5),
      notes: 'Second lactation cycle. Good feed conversion ratio.',
    },
    {
      owner: demoUser._id,
      tagId: 'COW-104',
      name: 'Maya (Heifer)',
      species: 'cow',
      breed: 'Holstein Friesian Cross',
      gender: 'female',
      ageMonths: 18,
      weight: 290,
      healthStatus: 'pregnant',
      stage: 'heifer',
      vaccinationHistory: [
        {
          vaccineName: 'Brucellosis (Strain 19)',
          dateAdministered: new Date(Date.now() - 300 * 24 * 60 * 60 * 1000),
          nextDueDate: null,
          administeredBy: 'Dr. Kabir',
          notes: 'Calfhood vaccination completed',
        },
      ],
      milkProduction: [],
      notes: 'Confirmed pregnant by AI on Oct 12. Expected calving July 2027.',
    },
    {
      owner: demoUser._id,
      tagId: 'COW-105',
      name: 'Kallu (Breeding Bull)',
      species: 'cow',
      breed: 'Sahiwal Red',
      gender: 'male',
      ageMonths: 48,
      weight: 560,
      healthStatus: 'healthy',
      stage: 'bull',
      vaccinationHistory: [
        {
          vaccineName: 'Foot and Mouth Disease (FMD)',
          dateAdministered: new Date(Date.now() - 100 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 80 * 24 * 60 * 60 * 1000),
          administeredBy: 'Dr. Kabir',
        },
      ],
      milkProduction: [],
      notes: 'Prime herd sire. Strong pedigree with high daughter milk indices.',
    },
    {
      owner: demoUser._id,
      tagId: 'GOAT-201',
      name: 'Kajoli (Black Bengal Doe)',
      species: 'goat',
      breed: 'Pure Black Bengal',
      gender: 'female',
      ageMonths: 20,
      weight: 24,
      healthStatus: 'healthy',
      stage: 'milking',
      vaccinationHistory: [
        {
          vaccineName: 'PPR (Peste des Petits Ruminants)',
          dateAdministered: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 165 * 24 * 60 * 60 * 1000),
          administeredBy: 'Livestock Field Assistant',
        },
      ],
      milkProduction: generateMilkLogs(0.8, 0.6),
      notes: 'Fecundity: Gave birth to triplets in last kidding.',
    },
    {
      owner: demoUser._id,
      tagId: 'GOAT-202',
      name: 'Sultan (Boer Buck)',
      species: 'goat',
      breed: 'Boer Cross',
      gender: 'male',
      ageMonths: 22,
      weight: 52,
      healthStatus: 'healthy',
      stage: 'bull',
      vaccinationHistory: [
        {
          vaccineName: 'PPR (Peste des Petits Ruminants)',
          dateAdministered: new Date(Date.now() - 200 * 24 * 60 * 60 * 1000),
          nextDueDate: new Date(Date.now() + 165 * 24 * 60 * 60 * 1000),
          administeredBy: 'Livestock Field Assistant',
        },
      ],
      milkProduction: [],
      notes: 'Fast growing buck for meat breed improvement.',
    },
  ]);

  console.log(`Seeded ${animals.length} livestock animals.`);

  console.log('Seeding balanced ration plan...');
  const maize = feeds.find((f) => f.name.includes('Maize'));
  const soy = feeds.find((f) => f.name.includes('Soybean'));
  const bran = feeds.find((f) => f.name.includes('Bran'));
  const napier = feeds.find((f) => f.name.includes('Napier'));
  const straw = feeds.find((f) => f.name.includes('Straw'));
  const mineral = feeds.find((f) => f.name.includes('Mineral'));

  await RationPlan.create({
    owner: demoUser._id,
    name: 'High Yield Dairy Herd Ration (15-18L Milk Target)',
    animalGroup: 'High Yield Milking Herd',
    species: 'cow',
    targetWeight: 450,
    dailyMilkYield: 16,
    milkFatPercentage: 4.0,
    selectedIngredients: [
      {
        ingredient: napier._id,
        name: napier.name,
        category: napier.category,
        quantityKg: 25,
        costPerKg: napier.costPerKg,
        subtotalCost: 125,
        dryMatterKg: 5.5,
        crudeProteinKg: 0.577,
        energyMJ: 48.4,
      },
      {
        ingredient: straw._id,
        name: straw.name,
        category: straw.category,
        quantityKg: 3.5,
        costPerKg: straw.costPerKg,
        subtotalCost: 28,
        dryMatterKg: 3.15,
        crudeProteinKg: 0.141,
        energyMJ: 21.42,
      },
      {
        ingredient: maize._id,
        name: maize.name,
        category: maize.category,
        quantityKg: 3.0,
        costPerKg: maize.costPerKg,
        subtotalCost: 126,
        dryMatterKg: 2.67,
        crudeProteinKg: 0.253,
        energyMJ: 34.71,
      },
      {
        ingredient: soy._id,
        name: soy.name,
        category: soy.category,
        quantityKg: 1.8,
        costPerKg: soy.costPerKg,
        subtotalCost: 122.4,
        dryMatterKg: 1.62,
        crudeProteinKg: 0.745,
        energyMJ: 20.73,
      },
      {
        ingredient: bran._id,
        name: bran.name,
        category: bran.category,
        quantityKg: 1.5,
        costPerKg: bran.costPerKg,
        subtotalCost: 57,
        dryMatterKg: 1.32,
        crudeProteinKg: 0.198,
        energyMJ: 13.86,
      },
      {
        ingredient: mineral._id,
        name: mineral.name,
        category: mineral.category,
        quantityKg: 0.12,
        costPerKg: mineral.costPerKg,
        subtotalCost: 16.8,
        dryMatterKg: 0.117,
        crudeProteinKg: 0,
        energyMJ: 0,
      },
    ],
    totalCost: 475.2,
    calculatedNutrition: {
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
    },
    notes: 'Well balanced daily TMR (Total Mixed Ration) for high producing dairy cows.',
  });

  console.log('Seeding transactions and ledger records...');
  const txDate = (daysAgo) => {
    const d = new Date();
    d.setDate(d.getDate() - daysAgo);
    return d;
  };

  await Transaction.insertMany([
    {
      owner: demoUser._id,
      type: 'income',
      category: 'milk_sale',
      amount: 4200,
      date: txDate(0),
      paymentMethod: 'cash',
      reference: 'INV-MS-2026-081',
      notes: 'Sold 60 Liters fresh raw cow milk @ 70 BDT/L to local dairy depot',
    },
    {
      owner: demoUser._id,
      type: 'income',
      category: 'milk_sale',
      amount: 4060,
      date: txDate(1),
      paymentMethod: 'mobile_banking',
      reference: 'INV-MS-2026-080',
      notes: 'Sold 58 Liters morning and evening milk to sweetmeat store',
    },
    {
      owner: demoUser._id,
      type: 'expense',
      category: 'feed_purchase',
      amount: 14500,
      date: txDate(2),
      paymentMethod: 'bank_transfer',
      reference: 'PO-FEED-4412',
      notes: 'Purchased 250kg Yellow Maize & 100kg Soybean Meal from mill',
    },
    {
      owner: demoUser._id,
      type: 'income',
      category: 'animal_sale',
      amount: 65000,
      date: txDate(4),
      paymentMethod: 'bank_transfer',
      reference: 'BULL-SALE-09',
      notes: 'Sold 1 year old Sahiwal cross young bull at Gabtoli livestock haat',
    },
    {
      owner: demoUser._id,
      type: 'expense',
      category: 'veterinary_service',
      amount: 2200,
      date: txDate(5),
      paymentMethod: 'cash',
      reference: 'VET-RX-319',
      notes: 'Routine herd fertility examination and pregnancy diagnosis for heifers',
    },
    {
      owner: demoUser._id,
      type: 'expense',
      category: 'labor_wages',
      amount: 12000,
      date: txDate(7),
      paymentMethod: 'mobile_banking',
      reference: 'PAYROLL-WK3',
      notes: 'Weekly farm helper and milker wages for 2 staff members',
    },
    {
      owner: demoUser._id,
      type: 'income',
      category: 'milk_sale',
      amount: 4340,
      date: txDate(3),
      paymentMethod: 'cash',
      reference: 'INV-MS-2026-079',
      notes: 'Sold 62 Liters milk to Aarong Milk chilling center collection point',
    },
    {
      owner: demoUser._id,
      type: 'expense',
      category: 'medicine_treatment',
      amount: 1800,
      date: txDate(8),
      paymentMethod: 'cash',
      reference: 'MED-INV-88',
      notes: 'Purchased anthelmintic dewormers (Albendazole) and liver tonic',
    },
  ]);

  console.log('Seeded financial transactions.');
  console.log('✅ Database seeding completed successfully!');
  await mongoose.disconnect();
  process.exit(0);
};

seedData().catch((err) => {
  console.error('Seed error:', err);
  process.exit(1);
});
