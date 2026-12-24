-- Expand the instruments catalog to 51 instruments:
--   11 forex (10 pairs + gold spot), 20 crypto, 20 US stocks/ETFs.
-- The runtime source of truth is lib/instruments.ts (code catalog); this table
-- mirrors it for DB-side tooling, reporting and future server-driven catalogs.
-- Idempotent: safe to re-run.

insert into public.instruments (symbol, asset_class, display_name, active, sort_order) values
  -- Forex (11)
  ('EURUSD', 'forex', 'Euro / US Dollar',              true,  10),
  ('GBPUSD', 'forex', 'British Pound / US Dollar',     true,  20),
  ('USDJPY', 'forex', 'US Dollar / Japanese Yen',      true,  30),
  ('AUDUSD', 'forex', 'Australian Dollar / US Dollar', true,  40),
  ('USDCAD', 'forex', 'US Dollar / Canadian Dollar',   true,  50),
  ('USDCHF', 'forex', 'US Dollar / Swiss Franc',       true,  60),
  ('NZDUSD', 'forex', 'New Zealand Dollar / US Dollar',true,  70),
  ('EURJPY', 'forex', 'Euro / Japanese Yen',           true,  80),
  ('GBPJPY', 'forex', 'British Pound / Japanese Yen',  true,  90),
  ('EURGBP', 'forex', 'Euro / British Pound',          true, 100),
  ('XAUUSD', 'forex', 'Gold Spot / US Dollar',         true, 105),
  -- Crypto (20)
  ('BTCUSD',  'crypto', 'Bitcoin',           true, 110),
  ('ETHUSD',  'crypto', 'Ethereum',          true, 120),
  ('SOLUSD',  'crypto', 'Solana',            true, 130),
  ('BNBUSD',  'crypto', 'BNB',               true, 140),
  ('XRPUSD',  'crypto', 'XRP',               true, 150),
  ('ADAUSD',  'crypto', 'Cardano',           true, 160),
  ('DOGEUSD', 'crypto', 'Dogecoin',          true, 170),
  ('AVAXUSD', 'crypto', 'Avalanche',         true, 180),
  ('LINKUSD', 'crypto', 'Chainlink',         true, 190),
  ('DOTUSD',  'crypto', 'Polkadot',          true, 200),
  ('TRXUSD',  'crypto', 'TRON',              true, 210),
  ('LTCUSD',  'crypto', 'Litecoin',          true, 220),
  ('BCHUSD',  'crypto', 'Bitcoin Cash',      true, 230),
  ('UNIUSD',  'crypto', 'Uniswap',           true, 240),
  ('ATOMUSD', 'crypto', 'Cosmos Hub',        true, 250),
  ('NEARUSD', 'crypto', 'NEAR Protocol',     true, 260),
  ('APTUSD',  'crypto', 'Aptos',             true, 270),
  ('ARBUSD',  'crypto', 'Arbitrum',          true, 280),
  ('OPUSD',   'crypto', 'Optimism',          true, 290),
  ('SUIUSD',  'crypto', 'Sui',               true, 300),
  -- Stocks / ETFs (20)
  ('AAPL', 'stocks', 'Apple Inc.',                    true, 310),
  ('MSFT', 'stocks', 'Microsoft Corp.',               true, 320),
  ('NVDA', 'stocks', 'NVIDIA Corp.',                  true, 330),
  ('TSLA', 'stocks', 'Tesla Inc.',                    true, 340),
  ('META', 'stocks', 'Meta Platforms Inc.',           true, 350),
  ('GOOGL','stocks', 'Alphabet Inc.',                 true, 360),
  ('AMZN', 'stocks', 'Amazon.com Inc.',               true, 370),
  ('SPY',  'stocks', 'SPDR S&P 500 ETF',              true, 380),
  ('QQQ',  'stocks', 'Invesco QQQ Trust',             true, 390),
  ('AMD',  'stocks', 'Advanced Micro Devices Inc.',   true, 400),
  ('NFLX', 'stocks', 'Netflix Inc.',                  true, 410),
  ('AVGO', 'stocks', 'Broadcom Inc.',                 true, 420),
  ('ORCL', 'stocks', 'Oracle Corp.',                  true, 430),
  ('CRM',  'stocks', 'Salesforce Inc.',               true, 440),
  ('ADBE', 'stocks', 'Adobe Inc.',                    true, 450),
  ('COST', 'stocks', 'Costco Wholesale Corp.',        true, 460),
  ('WMT',  'stocks', 'Walmart Inc.',                  true, 470),
  ('JPM',  'stocks', 'JPMorgan Chase & Co.',          true, 480),
  ('V',    'stocks', 'Visa Inc.',                     true, 490),
  ('PLTR', 'stocks', 'Palantir Technologies Inc.',    true, 500)
on conflict (symbol) do update set
  asset_class  = excluded.asset_class,
  display_name = excluded.display_name,
  active       = true,
  sort_order   = excluded.sort_order;