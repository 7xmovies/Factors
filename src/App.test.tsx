import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "./App";

describe("NODEWORKS foundation shell", () => {
  it("starts on the factory canvas", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Your factory starts here." })).toBeInTheDocument();
  });

  it("opens the machine library from the canvas", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Open machine library/ }));
    expect(screen.getByText("Machine catalogue")).toBeInTheDocument();
  });

  it("switches to the Power House view", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Power House/ }));
    expect(screen.getByRole("heading", { name: "Power House" })).toBeInTheDocument();
  });

  it("switches to Factory Management", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Management/ }));
    expect(screen.getByRole("heading", { name: "Factory Management" })).toBeInTheDocument();
  });
});
