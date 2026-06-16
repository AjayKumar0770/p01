export function formatCurrency(value: number | undefined): string {
  if (typeof value !== "number" || isNaN(value)) return "₹0.00";

  // Handle large abbreviations
  if (value >= 1e12) {
    return `₹${(value / 1e12).toFixed(2)} LCr`; // Lakh Crore
  }
  if (value >= 1e7) {
    return `₹${(value / 1e7).toFixed(2)} Cr`; // Crore
  }

  // Format with Indian numbering system and ₹ symbol for smaller numbers
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(value);
}

export function formatMarketCap(value: number | undefined): string {
  if (typeof value !== "number" || isNaN(value)) return "₹0.00 Cr";
  const inCr = value / 1e7;
  const formatted = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(inCr);
  return `₹${formatted} Cr`;
}

export function formatVolume(value: number | undefined): string {
  if (typeof value !== "number" || isNaN(value)) return "0";

  const numFormatter = new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  if (value >= 1e7) {
    return `${numFormatter.format(value / 1e7)} Cr`; // Crore
  }
  if (value >= 1e5) {
    return `${numFormatter.format(value / 1e5)} L`; // Lakh
  }
  if (value >= 1e3) {
    return `${numFormatter.format(value / 1e3)} K`; // Thousands
  }

  return new Intl.NumberFormat("en-IN").format(value);
}

