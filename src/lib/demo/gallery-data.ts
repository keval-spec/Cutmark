/**
 * "Real work" gallery samples, three per division. Each one is a real design
 * document built from a product template, so the gallery is rendered by the
 * same engine as proofs and print files.
 */
export interface GallerySample {
  product: string;
  title: string;
  caption: string;
  widthMm?: number;
  heightMm?: number;
  background?: string;
  /** Recolour text elements by placeholder key. */
  colors?: Record<string, string>;
  values: Record<string, string>;
}

export const GALLERY: Record<string, GallerySample[]> = {
  "labels-stickers": [
    { product: "custom-vinyl-stickers", title: "Brew Lab launch stickers", caption: "500 × die-cut holographic, 75 mm", values: { brand: "BREW LAB", tagline: "small batch coffee" }, background: "#0E0F12", colors: { brand: "#FFD600", tagline: "#FFFFFF" } },
    { product: "roll-labels", title: "Hillside honey jars", caption: "2,500 × white BOPP, matte laminate", values: { product: "Forest Honey", detail: "RAW · WILD · 350 g", maker: "Hillside Apiaries, Coorg" } },
    { product: "custom-vinyl-stickers", title: "Crumb & Co. box seals", caption: "1,000 × kraft circles, 50 mm", values: { brand: "Crumb & Co.", tagline: "baked this morning" }, background: "#E9D8B4", colors: { brand: "#5B3A29", tagline: "#5B3A29" } },
  ],
  "race-numbers": [
    { product: "race-bibs", title: "Monsoon 10K bibs", caption: "1,800 Tyvek bibs merged from CSV", values: { event: "MONSOON 10K · MUMBAI", number: "1024", name: "PRIYA" } },
    { product: "race-bibs", title: "Night Ride 50 numbers", caption: "Waterproof synthetic, reflective name", values: { event: "NIGHT RIDE 50 · PUNE", number: "357", name: "ARJUN" }, background: "#FFD600" },
    { product: "bike-helmet-number-set", title: "Ghat Gravel helmet set", caption: "Reflective vinyl, 400 riders", values: { number: "88" }, background: "#2F6BFF", colors: { number: "#FFFFFF" } },
  ],
  "mtb-boards": [
    { product: "mtb-handlebar-board", title: "Sahyadri Enduro Rd 3", caption: "250 Correx plates, rider-matched", values: { event: "SAHYADRI ENDURO · RD 3", number: "212", name: "KABIR S." } },
    { product: "mtb-handlebar-board", title: "Downhill Nationals", caption: "ACP keepsake plates for podium", values: { event: "DH NATIONALS 2026", number: "7", name: "MEERA" }, background: "#FF4A1C", colors: { name: "#0E0F12" } },
    { product: "mtb-frame-plate", title: "XC Series frame plates", caption: "PP frame plates, 120 riders", values: { event: "XC SERIES · LONAVALA", number: "64", name: "ROHAN" }, background: "#2BB673", colors: { name: "#0E0F12" } },
  ],
  stamps: [
    { product: "self-inking-stamp", title: "Northwind address stamp", caption: "Self-inking, 58 × 22 mm, blue ink", widthMm: 58, heightMm: 22, values: { company: "NORTHWIND TRADERS", line1: "14 MG Road, Pune 411001", line2: "GSTIN 27ABCDE1234F1Z5" }, colors: { company: "#1E40AF", line1: "#1E40AF", line2: "#1E40AF" } },
    { product: "round-rubber-stamp", title: "Brightpath school seal", caption: "Ø 40 mm round seal, violet", values: { company: "BRIGHTPATH", center: "PRINCIPAL" }, colors: { company: "#6D28D9", center: "#6D28D9" } },
    { product: "self-inking-stamp", title: "Received stamp", caption: "Heavy-duty body, red ink", widthMm: 47, heightMm: 18, values: { company: "RECEIVED", line1: "Accounts · Crumb & Co.", line2: "Date: ____ / ____ / 2026" }, colors: { company: "#B91C1C", line1: "#B91C1C", line2: "#B91C1C" } },
  ],
  trophies: [
    { product: "acrylic-trophy", title: "City Chess Open", caption: "Mirror-gold acrylic, walnut base", values: { place: "1st", title: "CHAMPION", name: "Ananya Rao", event: "City Chess Open 2026" } },
    { product: "acrylic-trophy", title: "Monsoon 10K podium", caption: "Frosted acrylic, 25 winners from CSV", values: { place: "2nd", title: "WOMEN 30–39", name: "Priya Nair", event: "Monsoon 10K · Mumbai" }, colors: { place: "#8A8F98" } },
    { product: "engraved-plaque", title: "Northwind service awards", caption: "Walnut plaques, A5", values: { title: "IN RECOGNITION OF", name: "Rahul Mehta", reason: "Ten years of outstanding service" } },
  ],
  "laser-cut": [
    { product: "laser-cut-sign", title: "Studio North storefront", caption: "UV-printed ACP, 900 × 300 mm", widthMm: 900, heightMm: 300, values: { name: "STUDIO NORTH", sub: "design · print · make" } },
    { product: "laser-cut-sign", title: "Crumb & Co. café sign", caption: "Birch plywood, engraved", values: { name: "Crumb & Co.", sub: "bakery · coffee · since 2019" }, background: "#C9A27A", colors: { name: "#3B2416", sub: "#3B2416" } },
    { product: "laser-cut-keychains", title: "Team keychains", caption: "Mirror acrylic, 250 names", values: { name: "ZOYA" }, background: "#FF4A1C", colors: { name: "#FFFFFF" } },
  ],
};
