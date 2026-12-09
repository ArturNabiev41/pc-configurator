# ER-диаграмма PC Configurator

Одна и та же диаграмма находится в README.md и в пояснительной записке (файл `docs/er-diagram.png` — готовая картинка для записки).

```mermaid
erDiagram
    User ||--o{ Build : "создаёт (userId)"
    Category ||--o{ Component : "содержит (categoryId)"
    Build ||--|{ BuildItem : "состоит из (buildId)"
    Component ||--o{ BuildItem : "входит в (componentId)"

    User {
        int id PK
        string name
        string email UK
        string passwordHash
        enum role "user | admin"
        datetime createdAt
        datetime updatedAt
    }
    Category {
        int id PK
        string name UK
        string slug UK
        string description
        datetime createdAt
    }
    Component {
        int id PK
        string name
        string manufacturer
        int categoryId FK
        decimal price "Decimal(12,2)"
        json specifications
        string description
        string imageUrl
        datetime createdAt
        datetime updatedAt
    }
    Build {
        int id PK
        int userId FK
        string name
        decimal budget
        enum purpose
        decimal totalPrice
        string description
        datetime createdAt
        datetime updatedAt
    }
    BuildItem {
        int id PK
        int buildId FK
        int componentId FK
        int quantity
        decimal priceAtCreation
    }
```

## Сущности

| Сущность | Назначение | PK | FK | Уникальные поля |
|---|---|---|---|---|
| User | Пользователь системы (guest в БД не хранится) | id | — | email |
| Category | Категория комплектующих (CPU, GPU, …) | id | — | name, slug |
| Component | Комплектующее с JSON-характеристиками | id | categoryId → Category.id | (categoryId, name) |
| Build | Сохранённая сборка пользователя | id | userId → User.id | — |
| BuildItem | Позиция сборки (связь многие-ко-многим Build ↔ Component) | id | buildId → Build.id, componentId → Component.id | (buildId, componentId) |

## Связи и кратность

| Связь | Кратность | ON DELETE | Пояснение |
|---|---|---|---|
| User → Build | 1 : N | CASCADE | При удалении пользователя удаляются его сборки |
| Category → Component | 1 : N | RESTRICT | Категорию с товарами удалить нельзя (API вернёт 409) |
| Build → BuildItem | 1 : N | CASCADE | Позиции удаляются вместе со сборкой |
| Component → BuildItem | 1 : N | RESTRICT | Комплектующее, используемое в сборке, удалить нельзя (409) |

Component и Build связаны «многие ко многим» через BuildItem.

## Индексы и ограничения

- UNIQUE: `User.email`, `Category.name`, `Category.slug`, `(Component.categoryId, Component.name)`, `(BuildItem.buildId, BuildItem.componentId)`.
- INDEX: `Component.manufacturer`, `Component.price`, `Build.userId`, `BuildItem.componentId`.
- CHECK (на уровне БД): `Component.price >= 0`, `Build.budget > 0`, `BuildItem.quantity > 0`.
- Деньги — `Decimal(12,2)`; характеристики — `JSONB`, структура проверяется на сервере Zod-схемой по категории (`server/src/validators/specifications.js`).

## Структура specifications по категориям

| Категория | Поля |
|---|---|
| cpu | socket, cores, threads, baseFrequency, boostFrequency, tdp, memoryTypes[], supportedChipsets[], integratedGraphics, perfScore |
| gpu | memory, memoryType, length, tdp, recommendedPsu, perfScore |
| motherboard | socket, chipset, memoryType, formFactor, maxMemory, ramSlots, m2Slots, sataPorts |
| ram | memoryType, capacity, frequency, modules |
| storage | storageType, capacity, interface, readSpeed |
| psu | wattage, formFactor, certification, modular |
| case | formFactor, supportedMotherboardFormats[], maxGpuLength, maxCoolerHeight, maxRadiatorSize, supportedPsuFormFactors[] |
| cooler | type, supportedSockets[], tdp, height, radiatorSize |

Поля сверх списка из задания (recommendedPsu, perfScore, supportedChipsets и др.) нужны для проверок совместимости и расчёта оценки.
