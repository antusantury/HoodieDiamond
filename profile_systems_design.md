# Дизайн систем профиля, балансов, инвентаря и вывода скинов для Hoodie Diamond

## Обзор
Этот документ описывает детальный дизайн систем профиля пользователей, отслеживания балансов (виртуальная валюта и реальные выводы), управления инвентарем для предметов/скинов, механики выводов (комиссии, лимиты, верификация) и интеграции с игровыми режимами. Дизайн обеспечивает безопасность, соответствие нормам и хороший пользовательский опыт.

## 1. Схема профиля пользователя с отслеживанием статистики

### База данных: Коллекция Users (расширение существующей)
```javascript
{
  _id: ObjectId,
  username: String (уникальный, 3-20 символов),
  email: String (уникальный, валидный email),
  password_hash: String (bcrypt),
  avatar: String (URL к изображению),
  level: Number (по умолчанию 1, увеличивается с опытом),
  experience: Number (по умолчанию 0, накапливается от игр),
  total_games_played: Number,
  total_wins: Number,
  total_losses: Number,
  total_bets: Number (сумма ставок),
  total_winnings: Number (сумма выигрышей),
  win_rate: Number (процент побед),
  favorite_game_mode: String (Slots/Cases/Contract/Upgrade),
  registration_date: Date,
  last_login: Date,
  is_verified: Boolean (KYC пройден),
  verification_level: String (None/Basic/Advanced),
  country: String,
  language: String (по умолчанию 'en'),
  notifications_enabled: Boolean,
  two_factor_enabled: Boolean,
  banned_until: Date (null если не забанен),
  created_at: Date,
  updated_at: Date
}
```

### Статистика в реальном времени
- Обновляется после каждой игры через Socket.io
- Включает: уровень (level up при достижении опыта), достижения (badges), рейтинг (на основе win_rate и total_winnings)

### Безопасность
- JWT токены с refresh
- Rate limiting на обновления профиля
- Логирование всех изменений

## 2. Система отслеживания балансов

### Виртуальная валюта (TON/Telegram Stars)
- Баланс хранится в поле `balance` коллекции Users
- Точность: до 4 десятичных знаков
- Минимальная ставка: 0.1 TON
- Максимальная ставка: 1000 TON (настраивается)

### Реальные выводы
- Интеграция с платежными шлюзами: Stripe, PayPal, TON Wallet
- Валюты: TON, USDT, фиат (RUB, USD)

### Схема транзакций: Коллекция Transactions
```javascript
{
  _id: ObjectId,
  user_id: ObjectId (ссылка на Users),
  type: String (deposit/withdrawal/bet/win/refund/fee),
  amount: Number (положительное для депозитов/выигрышей, отрицательное для ставок/выводов),
  currency: String (TON/USDT/USD/RUB),
  status: String (pending/approved/rejected/completed/failed),
  payment_method: String (Stripe/PayPal/TON/etc),
  transaction_id: String (внешний ID от шлюза),
  fee: Number (комиссия),
  description: String,
  metadata: Object (дополнительные данные, например game_session_id),
  created_at: Date,
  processed_at: Date
}
```

### Рабочий процесс баланса
1. Пользователь делает ставку → валидация баланса → вычет ставки → логирование транзакции
2. Результат игры → обновление баланса → логирование выигрыша/проигрыша
3. Депозит → обработка через шлюз → обновление баланса → уведомление
4. Вывод → верификация → обработка → обновление статуса

### Безопасность
- Двухфакторная аутентификация для выводов >100 TON
- Лимиты: дневной 500 TON, месячный 5000 TON
- Fraud detection: анализ паттернов транзакций

## 3. Система управления инвентарем

### Предметы/скины
- NFT-подобные предметы с динамической стоимостью на основе TON/Telegram Stars
- Типы: скины, аксессуары, редкие предметы

### Схема инвентаря: Коллекция Inventory
```javascript
{
  _id: ObjectId,
  user_id: ObjectId,
  item_id: String (уникальный ID предмета),
  item_type: String (skin/accessory/rare),
  name: String,
  description: String,
  rarity: String (common/uncommon/rare/epic/legendary),
  value: Number (в TON, динамический),
  image_url: String,
  attributes: Object (дополнительные свойства, например stats для скинов),
  acquired_from: String (Slots/Cases/Contract/Upgrade/Purchase),
  acquired_at: Date,
  is_equipped: Boolean,
  is_tradable: Boolean,
  market_price: Number (текущая рыночная цена),
  created_at: Date,
  updated_at: Date
}
```

### Механики
- Неограниченное хранение
- Drag-and-drop интерфейс для использования в играх
- Автоматическое обновление стоимости на основе рынка
- Торговля: P2P через встроенный маркетплейс

### Интеграция с играми
- Slots/Cases: генерируют предметы при выигрыше
- Contract: использует предметы для слияния
- Upgrade: использует предметы для апгрейда

## 4. Механика выводов скинов

### Процесс вывода
1. Пользователь выбирает предметы из инвентаря
2. Система рассчитывает стоимость (с комиссией)
3. Верификация: KYC если сумма >50 TON
4. Перевод на TON кошелек или конвертация в фиат

### Комиссии и лимиты
- Комиссия: 5% от стоимости предмета
- Минимальный вывод: 1 TON эквивалент
- Максимальный: 1000 TON в день
- Верификация уровней:
  - Basic: email + phone, лимит 100 TON
  - Advanced: ID документы, лимит 10000 TON

### Схема выводов скинов: Коллекция SkinWithdrawals
```javascript
{
  _id: ObjectId,
  user_id: ObjectId,
  items: Array (список item_id для вывода),
  total_value: Number (сумма в TON),
  fee: Number,
  net_amount: Number,
  withdrawal_method: String (TON_wallet/fiat_conversion),
  wallet_address: String (если TON),
  status: String (pending/verifying/processing/completed/rejected),
  verification_required: Boolean,
  verification_documents: Array (URLs к загруженным документам),
  processed_at: Date,
  created_at: Date
}
```

### Верификация
- Автоматическая проверка через AI (OCR для документов)
- Ручная проверка для сумм >1000 TON
- Время обработки: 1-24 часа

## 5. Интеграция с игровыми режимами

### Рабочие процессы
- **Slots**: Ставка → генерация результата → обновление баланса/инвентаря → логирование
- **Cases**: Выбор кейса → открытие → добавление предметов в инвентарь
- **Contract**: Выбор предметов → слияние → новый предмет в инвентаре
- **Upgrade**: Выбор предмета → апгрейд → успех/провал → обновление инвентаря

### Real-time обновления
- Socket.io события: balance_update, inventory_change, game_result
- Автоматические уведомления о достижениях, выигрышах

## 6. UI компоненты и пользовательский опыт

### Компоненты профиля
- ProfileCard: аватар, уровень, статистика
- StatsDashboard: графики win_rate, total_winnings
- Achievements: badges за достижения

### Баланс UI
- BalanceWidget: текущий баланс, кнопка депозита/вывода
- TransactionHistory: таблица с фильтрами, экспорт в CSV

### Инвентарь UI
- InventoryGrid: drag-and-drop сетка предметов
- ItemDetails: модальное окно с описанием, ценой
- Marketplace: P2P торговля

### Вывод UI
- WithdrawalForm: выбор предметов, расчет комиссии, подтверждение
- VerificationFlow: пошаговая верификация с загрузкой документов

### UX соображения
- Зеленый-серый цветовой схемы (#2E8B57, #808080)
- Responsive дизайн для мобильных
- Анимации для спинов, открытий кейсов
- Push-уведомления для важных событий

## 7. Безопасность и соответствие

### Безопасность
- Шифрование данных в покое и в транзите
- CSRF защита, XSS prevention
- Audit logs для всех финансовых операций
- Penetration testing ежемесячно

### Соответствие
- KYC/AML для выводов >100 TON
- GDPR для данных пользователей
- Age verification (18+)
- Responsible gaming: лимиты ставок, self-exclusion

### Мониторинг
- Fraud detection AI
- Real-time alerts для подозрительных транзакций
- Compliance reports для регуляторов