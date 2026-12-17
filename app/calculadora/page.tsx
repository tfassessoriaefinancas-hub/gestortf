import type { Metadata } from "next";
import FinancialCalculator from "../financial-calculator";

export const metadata: Metadata = {
  title: "Calculadora Financeira TF",
  description: "Simule antecipação de parcelas e descontos de juros.",
  manifest: "/calculadora.webmanifest",
};

export default function PublicCalculatorPage() {
  return <main className="sm-public-calc">
    <header className="sm-public-brand">
      <img src="/tf-logo-no-bg.png" alt="TF Assessoria e Finanças" />
      <span><b>Calculadora Financeira</b><small>Antecipação de parcelas</small></span>
    </header>
    <section className="sm-calc"><FinancialCalculator publicMode tema="simulador" /></section>
  </main>;
}
