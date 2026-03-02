"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import * as React from "react";
import { useReactToPrint } from "react-to-print";
import { Container, Button, Card, CardBody, CardHeader, Badge } from "@/components/ui";
import { ReportView } from "@/components/report-view";
import { computeAll } from "@/lib/calc";
import { useAppStore } from "@/lib/store";

function todayLabel() {
  return new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "2-digit" }).format(
    new Date()
  );
}

export default function ReportPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-screen">
          <Container className="py-10">
            <Card>
              <CardBody>
                <div className="text-sm text-slate-700">Loading report…</div>
              </CardBody>
            </Card>
          </Container>
        </div>
      }
    >
      <ReportPageInner />
    </React.Suspense>
  );
}

function ReportPageInner() {
  const params = useSearchParams();
  const routeId = params.get("routeId");
  const { state } = useAppStore();
  const route = state.routes.find((r) => r.id === routeId) ?? state.routes[0] ?? null;

  const computed = React.useMemo(() => {
    if (!route) return null;
    if (route.computed) return route.computed;
    return computeAll(route.inputs, state.ui.confidence, {
      createdAt: route.createdAt,
      updatedAt: route.updatedAt
    });
  }, [route, state.ui.confidence]);

  const reportRef = React.useRef<HTMLDivElement>(null);
  const handlePrint = useReactToPrint({
    content: () => reportRef.current,
    documentTitle: `Customer Savings Report - ${route?.routeName ?? "Route"}`
  });

  if (!route) {
    return (
      <div className="min-h-screen">
        <Container className="py-10">
          <Card>
            <CardBody>
              <div className="text-sm text-slate-700">No route found.</div>
              <div className="mt-4">
                <Link href="/analyze">
                  <Button>Back to Analyze</Button>
                </Link>
              </div>
            </CardBody>
          </Card>
        </Container>
      </div>
    );
  }

  // Render with computed attached (without mutating store)
  const routeWithComputed = { ...route, computed: computed ?? route.computed };

  return (
    <div className="min-h-screen">
      <div className="no-print border-b border-slate-200 bg-white">
        <Container className="py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Link href="/analyze" className="text-sm font-extrabold text-slate-900">
                ← Back
              </Link>
              <Badge tone="neutral">{todayLabel()}</Badge>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" onClick={() => window.print()}>
                Browser print
              </Button>
              <Button onClick={handlePrint}>Print / Save PDF</Button>
            </div>
          </div>
        </Container>
      </div>

      <Container className="py-8">
        <Card className="no-print">
          <CardHeader
            title="Customer Savings Report (printable)"
            subtitle="Use “Print / Save PDF” to export a shareable PDF."
          />
          <CardBody>
            <div className="text-sm text-slate-600">
              This report is generated from your current inputs and scenarios. For best results, use Chrome’s “Save as PDF”.
            </div>
          </CardBody>
        </Card>

        <div className="mt-6">
          <ReportView
            ref={reportRef}
            route={routeWithComputed}
            haulerName={state.ui.haulerName}
            reportDate={todayLabel()}
          />
        </div>
      </Container>
    </div>
  );
}

