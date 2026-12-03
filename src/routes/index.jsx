import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import PinGate from "@/components/host/PinGate";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Awards Reveal · After Dark Masquerade Ball" },
      { name: "description", content: "Host console for the After Dark Masquerade Ball awards reveal." },
    ],
  }),
  component: HostPage,
});

function HostPage() {
  const [error, setError] = useState("");
  const [nonce, setNonce] = useState(0);

  return (
    <PinGate
      onSubmit={() => {
        setError("Host access is not connected yet.");
        setNonce((n) => n + 1);
      }}
      error={error}
      errorNonce={nonce}
    />
  );
}