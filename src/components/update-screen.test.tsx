import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReleaseNotes } from "@/components/update-screen";

describe("ReleaseNotes", () => {
  it("removes markdown heading marks and keeps the heading text", () => {
    render(
      <ReleaseNotes notes={"## What's changed\n### Fixes\n- Fixed a bug"} />,
    );
    const box = screen.getByText(/What's changed/);
    expect(box.textContent).toBe("What's changed\nFixes\n- Fixed a bug");
    expect(box.textContent).not.toContain("#");
  });

  it("removes bold and backtick marks and keeps line breaks", () => {
    render(<ReleaseNotes notes={"- **Added** the `UpdateScreen`\r\n- Fixed repair"} />);
    const box = screen.getByText(/Added the UpdateScreen/);
    expect(box.textContent).toBe("- Added the UpdateScreen\n- Fixed repair");
  });

  it("wraps long words and URLs inside the box", () => {
    const url = `https://github.com/Gvx14/VW-Launcher/releases/tag/${"v".repeat(120)}`;
    render(<ReleaseNotes notes={`- Details: ${url}`} />);
    expect(screen.getByText(url, { exact: false })).toHaveClass("break-words");
  });

  it("renders nothing when notes are empty", () => {
    const { container } = render(<ReleaseNotes notes={"  \n##  \n"} />);
    expect(container).toBeEmptyDOMElement();
  });
});
