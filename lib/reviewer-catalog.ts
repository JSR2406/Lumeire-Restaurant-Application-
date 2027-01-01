const dishes = [
  { id: "demo-1", name: "Sample garden salad", description: "Fictional menu item", ingredients: "Seasonal greens", price: 12, category: "Appetizers", available: true, featured: true, image: null },
  { id: "demo-2", name: "Sample mushroom risotto", description: "Fictional menu item", ingredients: "Mushrooms and rice", price: 22, category: "Main Course", available: true, featured: true, image: null },
]
export function catalogResponse(featured = false) { return Response.json({ mode: "synthetic-preview", success: true, dishes: featured ? dishes.filter(d => d.featured) : dishes }, { headers: { "Cache-Control": "no-store" } }) }
