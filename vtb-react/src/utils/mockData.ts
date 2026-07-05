export interface ClientData {
  id: number;
  name: string;
  age: number;
  income: number;
  balance: number;
  assets: number;
  transactions: number;
  region: string;
  registrationDate: string;
  creditScore: number;
}

const regions = ['Москва', 'Санкт-Петербург', 'Казань', 'Екатеринбург', 'Новосибирск', 'Краснодар'];
const firstNames = ['Александр', 'Дмитрий', 'Иван', 'Сергей', 'Андрей', 'Михаил', 'Алексей', 'Владимир', 'Николай', 'Павел', 'Мария', 'Анна', 'Елена', 'Ольга', 'Наталья', 'Татьяна', 'Ирина', 'Екатерина', 'Светлана', 'Юлия'];
const lastNames = ['Иванов', 'Петров', 'Сидоров', 'Смирнов', 'Козлов', 'Новиков', 'Морозов', 'Попов', 'Волков', 'Соколов', 'Лебедев', 'Семенов', 'Егоров', 'Павлов', 'Алексеев'];

function generateRandomClient(id: number): ClientData {
  const age = Math.floor(Math.random() * 50) + 20; // 20-70
  const income = Math.floor(Math.random() * 350000) + 50000; // 50k-400k
  const balance = Math.floor(Math.random() * 5000000) + 10000; // 10k-5M
  const assets = Math.floor(Math.random() * 15000000) + 100000; // 100k-15M
  const transactions = Math.floor(Math.random() * 200) + 10; // 10-210
  const region = regions[Math.floor(Math.random() * regions.length)];
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)];
  const lastName = lastNames[Math.floor(Math.random() * lastNames.length)];
  const creditScore = Math.floor(Math.random() * 400) + 600; // 600-1000
  
  const year = 2020 + Math.floor(Math.random() * 5);
  const month = Math.floor(Math.random() * 12) + 1;
  const day = Math.floor(Math.random() * 28) + 1;
  const registrationDate = `${year}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
  
  return {
    id,
    name: `${lastName} ${firstName}`,
    age,
    income,
    balance,
    assets,
    transactions,
    region,
    registrationDate,
    creditScore
  };
}

// Генерируем 100 клиентов
export const clientsData: ClientData[] = Array.from({ length: 100 }, (_, i) => generateRandomClient(i + 1));

export function getFilteredClients(
  data: ClientData[],
  filters: {
    ageRange?: [number, number];
    incomeRange?: [number, number];
    regions?: string[];
    searchQuery?: string;
  }
): ClientData[] {
  return data.filter(client => {
    if (filters.ageRange && (client.age < filters.ageRange[0] || client.age > filters.ageRange[1])) {
      return false;
    }
    if (filters.incomeRange && (client.income < filters.incomeRange[0] || client.income > filters.incomeRange[1])) {
      return false;
    }
    if (filters.regions && filters.regions.length > 0 && !filters.regions.includes(client.region)) {
      return false;
    }
    if (filters.searchQuery) {
      const query = filters.searchQuery.toLowerCase();
      return client.name.toLowerCase().includes(query) || client.id.toString().includes(query);
    }
    return true;
  });
}

export function calculateInsights(data: ClientData[]) {
  const totalClients = data.length;
  const averageBalance = data.reduce((sum, client) => sum + client.balance, 0) / totalClients;
  const averageIncome = data.reduce((sum, client) => sum + client.income, 0) / totalClients;
  const averageAssets = data.reduce((sum, client) => sum + client.assets, 0) / totalClients;
  const totalTransactions = data.reduce((sum, client) => sum + client.transactions, 0);
  
  const topClients = [...data]
    .sort((a, b) => b.balance - a.balance)
    .slice(0, 5);
  
  return {
    totalClients,
    averageBalance,
    averageIncome,
    averageAssets,
    totalTransactions,
    topClients
  };
}
