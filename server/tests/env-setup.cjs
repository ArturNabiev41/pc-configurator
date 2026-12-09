process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-only-secret-not-for-production-0123456789';
process.env.ARGON2_MEMORY_COST = '4096'; // быстрее в тестах
process.env.ARGON2_TIME_COST = '2';
