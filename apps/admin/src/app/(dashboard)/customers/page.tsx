const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3000";

import { CustomersClient } from "./CustomersClient";

export default function CustomersPage() {
  return (
    <main className="p-8 max-w-3xl mx-auto w-full">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-white">Customers</h1>
        <p className="text-white/60">Look up any account by phone number</p>
      </header>

      <CustomersClient apiUrl={API_URL} />
    </main>
  );
}
