ALTER TABLE "Dish"
ADD COLUMN "imagePath" TEXT;

CREATE UNIQUE INDEX "Dish_imagePath_key" ON "Dish"("imagePath");
