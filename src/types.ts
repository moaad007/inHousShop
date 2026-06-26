export interface Riad {
  id: number;
  slug: string;
  name: string;
  logo: string;
  commission: number;
  username?: string;
  password?: string;
  createdAt: string;
}

export interface Product {
  id: number;
  name: string;
  description: string;
  price: number;
  wholesaleCost: number;
  artisanName: string;
  artisanPhone: string;
  image: string;
  createdAt: string;
}

export interface Order {
  id: number;
  guestToken: string;
  guestName: string;
  roomNumber: string;
  guestPhone: string;
  status: 'PENDING' | 'CONFIRMED' | 'DELIVERED' | 'CANCELLED';
  productId: number;
  riadId: number;
  createdAt: string;
  product: Product;
  riad: Riad;
}

export interface BannedToken {
  id: number;
  token: string;
  createdAt: string;
}

export interface AnalyticsData {
  counts: {
    total: number;
    pending: number;
    confirmed: number;
    delivered: number;
    cancelled: number;
  };
  financials: {
    grossRevenue: number;
    totalWholesale: number;
    totalCommission: number;
    netProfit: number;
  };
  chartData: Array<{
    date: string;
    orders: number;
    revenue: number;
    commission: number;
  }>;
}
