// Types shared by the portal, plus sample data for the screens the API does not cover yet:
// dashboard charts, earnings, analytics, reviews and team. Live data comes from src/api.

import type { PromotionInput } from '../api/promotions'

export type OrderStatus = 'incoming' | 'prep' | 'ready' | 'completed' | 'cancelled'

export interface OrderItem {
  qty: number
  name: string
  detail?: string
  price: number
}

export interface Order {
  uuid: string
  /** Short reference shown to people. */
  id: string
  customer: string
  phone: string
  address: string
  items: OrderItem[]
  total: number
  status: OrderStatus
  /** The API already has the order as Preparing, not only Accepted. */
  cooking: boolean
  createdAt: number
  placedAt: string
  minsAgo: number
  /** Cook timer, only known on the device that accepted the order. */
  prepMins?: number
  prepLeft?: number
}

export interface Meal {
  id: string
  name: string
  description: string
  price: number
  discountPrice?: number
  category: string
  categoryId: string
  prepMins: number
  prepTime: string
  options: string
  addOns: { id?: string; name: string; price: number; on: boolean }[]
  addOnGroupId?: string
  available: boolean
  image: string
}

export const addOns = [
  { name: 'Extra Pepper Sauce Cup', price: 300 },
  { name: 'Grilled Chicken Drumstick', price: 1800 },
  { name: 'Fried Sweet Plantain (Dodo)', price: 1000 },
]

export const hourlySales = [
  { t: '9 AM', v: 8000 },
  { t: '10 AM', v: 14500 },
  { t: '11 AM', v: 26000 },
  { t: '12 PM', v: 48000 },
  { t: '1 PM', v: 71200 },
  { t: '2 PM', v: 63500 },
  { t: '3 PM', v: 37000 },
  { t: '4 PM', v: 18500 },
  { t: '5 PM', v: 15000 },
  { t: '6 PM', v: 22000 },
  { t: '7 PM', v: 24500 },
]

export const weeklySales = [
  { t: 'Mon', v: 296000 },
  { t: 'Tue', v: 274000 },
  { t: 'Wed', v: 312000 },
  { t: 'Thu', v: 301000 },
  { t: 'Fri', v: 389000 },
  { t: 'Sat', v: 412000 },
  { t: 'Sun', v: 455000 },
]

export const topMeals = [
  { name: 'Smoky Jollof & Chicken', orders: '38 orders', revenue: 106400, growth: 24 },
  { name: 'Amala with Gbegiri & Ewedu', orders: '29 orders', revenue: 92800, growth: 18 },
  { name: 'Spicy Beef Suya Platter', orders: '21 orders', revenue: 73500, growth: 9 },
  { name: 'Fried Plantain (Dodo Portion)', orders: '45 add-ons', revenue: 45000, growth: 31 },
]

export const weeklyRevenue = [
  { week: 'Week 1', delivery: 0.62, pickup: 0.36 },
  { week: 'Week 2', delivery: 0.74, pickup: 0.41 },
  { week: 'Week 3', delivery: 0.86, pickup: 0.46 },
  { week: 'Week 4 (Peak)', delivery: 0.95, pickup: 0.49 },
]

export const peakHours = [
  { label: '12:00 PM - 02:30 PM', sub: '(Lunch Rush)', pct: 48, color: 'bg-brand', text: 'text-brand' },
  { label: '06:00 PM - 09:30 PM', sub: '(Dinner & Grills)', pct: 36, color: 'bg-ink', text: 'text-ink' },
  { label: '08:30 AM - 11:30 AM', sub: '(Breakfast / Early)', pct: 16, color: 'bg-gray-500', text: 'text-muted' },
]

export const categoryPerformance = [
  { name: 'Rice & Pastas', items: '10 Meals', units: '542 Orders', revenue: 2168000, share: 44.3, growth: 18.5 },
  { name: 'Swallow & Native Soups', items: '8 Meals', units: '312 Orders', revenue: 1435200, share: 29.3, growth: 14.2 },
  { name: 'Grills & Suya', items: '6 Meals', units: '188 Orders', revenue: 846000, share: 17.3, growth: 28.1 },
  { name: 'Sides & Beverages', items: '10 Items', units: '410 Add-ons', revenue: 443100, share: 9.1, growth: 34.0 },
]

export const transactions = [
  { ref: 'PAY-OYO-09281', date: '10 Nov 2026, 06:15 AM', type: 'Daily Bank Payout', gross: 312400, commission: 0, net: 312400, status: 'payout' as const },
  { ref: 'ORD-OYO-9815', date: '11 Nov 2026, 01:10 PM', type: 'Order: 3x Suya + Drinks', gross: 11500, commission: 1725, net: 9775, status: 'cleared' as const },
  { ref: 'ORD-OYO-9802', date: '11 Nov 2026, 12:45 PM', type: 'Order: 2x Amala Abula Meal', gross: 7000, commission: 1050, net: 5950, status: 'cleared' as const },
  { ref: 'ORD-OYO-9794', date: '11 Nov 2026, 11:20 AM', type: 'Order: Party Jollof Combo', gross: 4200, commission: 630, net: 3570, status: 'cleared' as const },
  { ref: 'PAY-OYO-09244', date: '09 Nov 2026, 06:15 AM', type: 'Daily Bank Payout', gross: 287950, commission: 0, net: 287950, status: 'payout' as const },
]

export interface Review {
  id: string
  name: string
  rating: number
  when: string
  verified: string
  order: string
  text: string
  items?: string[]
  reply?: { text: string; when: string }
  hasPhoto?: boolean
}

export const initialReviews: Review[] = [
  {
    id: 'r1',
    name: 'Folashade Adeleke',
    rating: 5,
    when: 'Yesterday at 2:40 PM',
    verified: 'Verified OYO Delivery Order',
    order: '#OYO-9781',
    text: 'The party jollof rice was exceptionally smoky, exactly how traditional wedding rice tastes! Chicken was tender and deeply seasoned, and the plantains were sweet. Fast delivery to Bodija within 25 minutes. Will definitely be making Bukka Hut my daily lunch spot.',
    items: ['Special Smoky Jollof', 'Pepper Chicken'],
    reply: {
      text: 'Thank you so much Folashade! Our head chef takes deep pride in our authentic firewood smoking technique. We look forward to cooking your next lunch feast!',
      when: 'Yesterday, 4:10 PM',
    },
    hasPhoto: true,
  },
  {
    id: 'r2',
    name: 'Tunde Oladipo',
    rating: 4,
    when: '2 days ago',
    verified: 'Verified Order',
    order: '#OYO-9742',
    text: "Amala and Gbegiri was delicious and hot on arrival. The goat meat was very soft. Only reason for 4 stars is that I requested extra stew on the side but didn't get enough. Please include more pepper stew next time!",
  },
  {
    id: 'r3',
    name: 'Grace Eze',
    rating: 5,
    when: '3 days ago',
    verified: 'Verified OYO Delivery Order',
    order: '#OYO-9720',
    text: 'Best suya in Ibadan, no contest. The yaji was perfectly balanced and the onions were fresh.',
    items: ['Special Grilled Beef Suya'],
  },
  {
    id: 'r4',
    name: 'Segun Ajayi',
    rating: 3,
    when: '4 days ago',
    verified: 'Verified Order',
    order: '#OYO-9701',
    text: 'Food was tasty but delivery took about 50 minutes and the rice was a bit cold on arrival.',
  },
]

export const ratingBreakdown = [
  { stars: 5, count: 395 },
  { stars: 4, count: 58 },
  { stars: 3, count: 19 },
  { stars: 2, count: 7 },
  { stars: 1, count: 3 },
]

export interface Promotion {
  id: string
  name: string
  code: string
  description: string
  cap?: number
  period: string
  eligible: string
  status: 'active' | 'scheduled' | 'expired'
  /** False when paused or saved as a draft. */
  on: boolean
  /** As the API stores it, sent back whole when pausing or resuming. */
  input: PromotionInput
}

export const weekDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

/** Names as the API spells them. */
export const nigerianStates = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu',
  { value: 'FCT', label: 'FCT Abuja' },
  'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo',
  'Plateau', 'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara',
]

/** The API only accepts these values. */
export const restaurantTypes = [
  { value: 'FastFood', label: 'Fast food' },
  { value: 'CasualDining', label: 'Casual dining' },
  { value: 'FineDining', label: 'Fine dining' },
  { value: 'Buffet', label: 'Buffet' },
  { value: 'Cafe', label: 'Cafe' },
  { value: 'Bakery', label: 'Bakery' },
  { value: 'FoodTruck', label: 'Food truck' },
  { value: 'Takeaway', label: 'Takeaway' },
  { value: 'Bistro', label: 'Bistro' },
  { value: 'BarAndGrill', label: 'Bar and grill' },
  { value: 'Steakhouse', label: 'Steakhouse' },
  { value: 'FamilyRestaurant', label: 'Family restaurant' },
  { value: 'SeafoodRestaurant', label: 'Seafood restaurant' },
]

export const cuisines = ['Nigerian', 'Italian', 'Chinese', 'Indian', 'Mexican', 'Japanese', 'Mediterranean', 'American', 'Thai', 'French']
