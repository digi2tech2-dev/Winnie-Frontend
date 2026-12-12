import { describe, expect, it } from "vitest";
import { normalizeOrder } from "./orders";

describe("normalizeOrder purchase name (WEB-013)", () => {
  it("prefers the clear purchase label from the backend", () => {
    const order = normalizeOrder({ _id: "o1", productId: { _id: "p1", name: "500 AED", purchaseLabel: "Amazon (AE) - 500 AED" } });
    expect(order.productName).toBe("Amazon (AE) - 500 AED");
  });

  it("falls back to the product name for older responses", () => {
    expect(normalizeOrder({ _id: "o2", productId: { _id: "p2", name: "500 AED" } }).productName).toBe("500 AED");
  });
});
