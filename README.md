# FarmHishab - Veterinary & Animal Farm Management

A full-stack Veterinary & Animal Farm Management web application built for dairy, cattle, goat, and livestock operations. Features an interactive **Ration Formulation Tool** (NRC/ICAR standards), **Livestock Health & Milk Records Tracking**, **Nutritional Feed Inventory**, and an **Expense & Income Ledger**.

---

## 🌟 Key Features

1. **Farm Operations Dashboard**:
   - **4 KPI Summary Cards**: Total Animals, Daily Milk Yield (L), Feed Stock Alerts, and Monthly Profit/Loss.
   - 7-Day interactive Milk Production trend chart.
   - Herd status breakdown (Lactating, Healthy, Pregnant, Sick, Under Treatment).
   - Upcoming vaccination booster schedule with overdue status alerts.
   - Low feed stock warnings and recent transactions list.

2. **Livestock Animal Management**:
   - Ear Tag ID, Name, Species (Cow, Goat, Buffalo, Sheep, Poultry), Breed, Gender, Age in months, and Weight.
   - Production stage (Milking, Dry, Heifer, Calf, Bull).
   - **Vaccination Timeline**: Log vaccine name, administered date, booster due date, and attending veterinarian.
   - **Daily Milk Production Logging**: Morning yield, evening yield, total yield, and fat percentage.

3. **Feed & Nutritional Inventory**:
   - Track feeds across categories: Green Forage, Dry Roughage, Energy Grain, Protein Cake/Meal, Agro Byproduct, Minerals & Vitamins.
   - Comprehensive nutritional profiles: Dry Matter (DM %), Crude Protein (CP %), Metabolizable Energy (ME MJ/kg), Crude Fiber (CF %), Calcium (Ca %), and Phosphorus (P %).
   - Stock quantities (kg), unit costs (৳/kg), minimum threshold alerts, and quick stock adjustment (+ delivery / - usage).

4. **NRC Livestock Ration Formulation Balancer**:
   - Live interactive ration balancer comparing formulated diets against animal standard requirements.
   - Select an animal from your herd (or configure target weight, daily milk yield, and species).
   - Dynamically calculates:
     - **Dry Matter Intake (DMI)** requirement and formulated intake.
     - **Crude Protein (CP %)** requirement (g & %) and formulated percentage.
     - **Metabolizable Energy (ME MJ)** requirement and formulated energy density.
     - **Ration Economics**: Total daily feed cost (৳/day) and **feed cost per liter of milk produced (৳/L)**.
     - Adequacy status badges: *Balanced (95%-115%)*, *Deficit (<95%)*, or *Surplus (>115%)*.
   - Save custom ration plans and reload them anytime.

5. **Expense & Income Ledger**:
   - Farm accounting with income (Milk sales, Livestock sales, Products) and expenses (Feed, Medicine/Vaccines, Vet services, Labor, Utilities).
   - Real-time Net Farm Balance (৳) and category breakdown.
   - Filter by transaction type, category, date range, or search reference.

---

## 🏗️ Architecture & Tech Stack

```
farmhishab/
├── client/                     # Frontend (React 19, Vite, Tailwind CSS v4, Lucide Icons)
│   ├── src/
│   │   ├── api/axios.js        # Axios instance with JWT interceptor
│   │   ├── context/AuthContext # Authentication provider (Login, Register, Demo Quick-Login)
│   │   ├── components/         # Layout (Sidebar), MetricCard, Modal, Badge
│   │   └── pages/              # Dashboard, Animals, Inventory, RationPlanner, Ledger, Login, Register
│   ├── vite.config.js          # Vite config with @tailwindcss/vite and /api proxy
│   └── package.json
│
├── server/                     # Backend (Node.js, Express.js, Mongoose / MongoDB Atlas)
│   ├── config/db.js            # MongoDB connection with serverless connection pooling
│   ├── models/                 # User, Animal, Inventory, RationPlan, Transaction
│   ├── controllers/            # auth, animal, inventory, ration, transaction, dashboard
│   ├── routes/                 # Express REST API routes
│   ├── middleware/             # JWT auth protection & global error handler
│   ├── scripts/seed.js         # Comprehensive demo dataset seed script
│   ├── api/index.js            # Serverless function entrypoint for Vercel
│   ├── app.js                  # Express application setup (CORS, middlewares, routes)
│   ├── server.js               # Standalone HTTP server for local dev & VPS
│   ├── vercel.json             # Vercel deployment configuration
│   ├── .env.example            # Environment variables template
│   └── package.json
│
├── vercel.json                 # Monorepo unified Vercel deployment configuration
└── package.json                # Root workspace configuration
```

---

## 🚀 Getting Started Locally

### Prerequisites
- Node.js v18+ and npm
- MongoDB running locally on port 27017 or a MongoDB Atlas connection URI

### 1. Configure Server Environment
In `/server`, create a `.env` file (copied from `.env.example`):
```bash
cp server/.env.example server/.env
```
Default local values:
```env
MONGO_URI=mongodb://localhost:27017/farmhishab
JWT_SECRET=your_jwt_secret_key_change_in_production_min32chars
PORT=5000
CLIENT_URL=http://localhost:5173
```

### 2. Install Dependencies & Seed Sample Data
From the repository root:
```bash
# Install server dependencies
cd server && npm install

# Seed demo farm data (demo user, cows, feed inventory, ration plan, transactions)
npm run seed

# Install client dependencies
cd ../client && npm install
```

### 3. Start Development Servers
In two separate terminals:

**Terminal 1 (Backend Server):**
```bash
cd server
npm start
# Runs Express on http://localhost:5000
```

**Terminal 2 (Frontend Client):**
```bash
cd client
npm run dev
# Runs React Vite on http://localhost:5173
```

### 4. One-Click Demo Login
Open **http://localhost:5173** in your browser. On the login page:
- Click the **"One-Click Demo Login"** button, or sign in manually with:
  - **Email:** `demo@farmhishab.com`
  - **Password:** `password123`

---

## ☁️ Deployment on Vercel

The backend is configured to deploy directly to Vercel as serverless functions.

### Deploying the Backend (`/server`):
1. Import the repository in [Vercel](https://vercel.com).
2. Set the **Root Directory** to `server`.
3. In Project Settings -> **Environment Variables**, add:
   - `MONGO_URI`: Your MongoDB Atlas connection string (`mongodb+srv://...`)
   - `JWT_SECRET`: A strong secret key (32+ random characters)
   - `NODE_ENV`: `production`
4. The included [server/vercel.json](file:///home/antigravity/Abbasar/farmhishab/server/vercel.json) routes incoming requests to [server/api/index.js](file:///home/antigravity/Abbasar/farmhishab/server/api/index.js) running the Express application.

### Unified Monorepo Deployment:
The root [vercel.json](file:///home/antigravity/Abbasar/farmhishab/vercel.json) also supports deploying both the React static build and Express serverless functions under a single Vercel project domain.

---

## 📊 Core Mongoose Schemas

- **`User`**: Farm owner details (`name`, `farmName`, `email`, `password` with bcrypt pre-save hash, `phone`, `address`).
- **`Animal`**: Livestock tag (`tagId`, `name`, `species`, `breed`, `gender`, `ageMonths`, `weight`, `healthStatus`, `stage`, `vaccinationHistory[]`, `milkProduction[]`).
- **`Inventory`**: Feed ingredient (`name`, `category`, `stockQuantity`, `unit`, `costPerKg`, `minThreshold`, `nutritionalValues: { dryMatter, crudeProtein, metabolizableEnergy, crudeFiber, calcium, phosphorus }`).
- **`RationPlan`**: Formulation (`name`, `species`, `targetWeight`, `dailyMilkYield`, `selectedIngredients[]`, `totalCost`, `calculatedNutrition: { dryMatterIntakeKg, crudeProteinPercentage, metabolizableEnergyMJ, requirementComparison }`).
- **`Transaction`**: Financial ledger (`type: income/expense`, `category`, `amount`, `date`, `paymentMethod`, `reference`, `notes`).
