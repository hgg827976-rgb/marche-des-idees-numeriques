import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { splitGuideCover } from "@/lib/guide-cover";

const mocks = vi.hoisted(() => ({ insert: vi.fn() }));
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}));
vi.mock("@/hooks/use-data", () => ({
  useAction: (run: (value: FormData) => unknown) => ({
    mutate: (value: FormData) => run(value),
    isPending: false,
  }),
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ insert: mocks.insert }) },
}));

import { GuideForm } from "@/routes/_authenticated/admin.guides.$id";

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("éditeur de guide", () => {
  it("enregistre le contenu intact depuis l'aperçu avec sa couverture", () => {
    render(<GuideForm g={null} />);
    const body = "Texte complet\n\n![image](https://example.com/image.jpg)\n";
    fireEvent.change(screen.getByLabelText("Titre"), { target: { value: "Titre du guide" } });
    fireEvent.change(screen.getByLabelText("Texte du guide"), { target: { value: body } });
    fireEvent.change(screen.getByLabelText("Image de couverture (URL)"), {
      target: { value: "https://example.com/couverture.jpg" },
    });
    fireEvent.change(screen.getByLabelText("Texte alternatif de la couverture"), {
      target: { value: "Une illustration" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Aperçu" }));
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(mocks.insert).toHaveBeenCalledOnce();
    const call = mocks.insert.mock.calls[0];
    if (!call) throw new Error("Le guide n'a pas été enregistré");
    expect(splitGuideCover(call[0].body)).toEqual({
      body,
      cover: { url: "https://example.com/couverture.jpg", alt: "Une illustration" },
    });
  });
});
