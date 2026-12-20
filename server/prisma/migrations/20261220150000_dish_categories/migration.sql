-- Additive only; preserve this table on application rollback if it contains user-created categories.
CREATE TABLE "DishCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DishCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DishCategory_normalizedName_key" ON "DishCategory"("normalizedName");

INSERT INTO "DishCategory" ("id", "name", "normalizedName") VALUES
    ('base-category-plats', 'Plats', 'plats'),
    ('base-category-pains-garnis', 'Pains garnis', 'pains garnis'),
    ('base-category-boissons', 'Boissons', 'boissons'),
    ('base-category-biscuits-sucrees', 'Biscuits & sucreries', 'biscuits & sucreries'),
    ('base-category-chips-snacks-sales', 'Chips & snacks salés', 'chips & snacks salés'),
    ('base-category-autres', 'Autres', 'autres')
ON CONFLICT DO NOTHING;

ALTER TABLE "OrderItem"
ADD COLUMN "dishNameAtSale" TEXT,
ADD COLUMN "categoryAtSale" TEXT;

-- Category access is mediated by the application API, which enforces manager authorization.
ALTER TABLE "DishCategory" ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE "DishCategory"
FROM PUBLIC, anon, authenticated, service_role;
