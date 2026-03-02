# Route Savings Analyzer

Customer-facing web app that waste hauling operators can use during a live sales call to quantify cost savings from installing dumpster fill sensors (reduced air pulls, miles, labor hours, overflows, and emergency pickups).

## Stack

- Next.js (App Router) + TypeScript
- Tailwind CSS
- Recharts (scenario + sensitivity charts)
- `react-to-print` (Print / Save PDF export)
- All calculations are client-side (no backend in v1)

## Getting started

### Prereqs

- Node.js 18+ (recommended 20+)

### Install + run

```bash
cd route-savings-analyzer
npm install
npm run dev
```

Open `http://localhost:3000`.

## How to use

- Start on `/` to create an analysis (Quick Mode recommended).
- Use `/analyze` to edit inputs, view scenarios, and run sensitivity analysis.
- Click **Generate report** to open `/report` and **Print / Save PDF**.

## Detailed Mode CSV

Optional stop-level CSV upload with columns:

- `stop_id` (string)
- `scheduled_pickups_per_week` (number)
- `baseline_needed_pickup_rate_pct` (number 0–100)
- Optional: `avg_service_minutes`, `stop_name`, `lat`, `lon`

The app derives:

- weighted baseline air pull rate
- stops/day scheduled (from weekly scheduled pickups)
- weighted average minutes/stop (if provided)

## Tests

```bash
npm test
```

## Deploy

This is a standard Next.js app. You can deploy to Vercel or any platform that supports Next.js:

```bash
npm run build
npm start
```

## Disclaimer

Estimates are based on provided inputs and industry benchmarks; actual results depend on operations, routing, driver behavior, container utilization, and adoption of sensor-driven scheduling.

