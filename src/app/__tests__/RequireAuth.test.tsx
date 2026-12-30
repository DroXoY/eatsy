import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import { RequireAuth } from "@/app/router";
import { useAuthStore } from "@/features/auth/authStore";
import type { User } from "@/shared/types/api";

const studentUser: User = {
  id: 2,
  name: "MHS 1",
  role: "student",
  nim: "24410100001",
  username: "mhs1",
  email: "mhs1@dinamika.ac.id",
  phone: null,
  is_active: true,
  tenant: null,
};

function LoginProbe() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "NONE";
  return <div>Halaman Login (from={from})</div>;
}

function renderGuard(initialEntry = "/profile") {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<LoginProbe />} path="/login" />
        <Route
          element={
            <RequireAuth allowedRoles={["student"]}>
              <div>Konten Profil Mahasiswa</div>
            </RequireAuth>
          }
          path="/profile"
        />
        <Route
          element={
            <RequireAuth allowedRoles={["student"]}>
              <div>Konten Checkout</div>
            </RequireAuth>
          }
          path="/checkout"
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("RequireAuth hydration guard", () => {
  beforeEach(() => {
    useAuthStore.setState({ token: null, user: null, hydrated: false });
  });

  it("waits for Zustand hydration before redirecting to /login", () => {
    renderGuard("/profile");
    expect(screen.getByText("Memuat halaman...")).toBeInTheDocument();
    expect(screen.queryByText(/Halaman Login/)).not.toBeInTheDocument();
  });

  it("redirects unauthenticated user from /profile to /login without saving /profile as redirect target", () => {
    useAuthStore.setState({ token: null, user: null, hydrated: true });
    renderGuard("/profile");
    expect(screen.getByText("Halaman Login (from=NONE)")).toBeInTheDocument();
  });

  it("preserves /checkout as redirect target when unauthenticated user visits /checkout", () => {
    useAuthStore.setState({ token: null, user: null, hydrated: true });
    renderGuard("/checkout");
    expect(screen.getByText("Halaman Login (from=/checkout)")).toBeInTheDocument();
  });

  it("renders protected route for authenticated user after hydration", () => {
    useAuthStore.setState({ token: "valid-token", user: studentUser, hydrated: true });
    renderGuard("/profile");
    expect(screen.getByText("Konten Profil Mahasiswa")).toBeInTheDocument();
  });
});
