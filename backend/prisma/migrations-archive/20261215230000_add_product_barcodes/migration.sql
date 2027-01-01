BEGIN;

CREATE SEQUENCE product_barcode_seq AS integer
    MINVALUE 80000000 MAXVALUE 89999999 START WITH 80000000;

ALTER TABLE "Product" ADD COLUMN "barcode" INTEGER;
CREATE UNIQUE INDEX "Product_barcode_key" ON "Product"("barcode");
CREATE INDEX "Product_trimmed_sku_for_barcode_idx"
    ON "Product" ((btrim("sku", E' \t\n\r\f' || chr(11))));

CREATE FUNCTION next_product_barcode() RETURNS integer
LANGUAGE plpgsql VOLATILE AS $$
DECLARE
    candidate integer;
BEGIN
    LOOP
        candidate := nextval('product_barcode_seq')::integer;
        -- Skip legacy numeric SKUs and explicitly assigned codes from restores.
        IF NOT EXISTS (
            SELECT 1 FROM "Product"
            WHERE btrim("sku", E' \t\n\r\f' || chr(11)) = candidate::text
                OR "barcode" = candidate
        ) THEN
            RETURN candidate;
        END IF;
    END LOOP;
END;
$$;

ALTER TABLE "Product" ALTER COLUMN "barcode" SET DEFAULT next_product_barcode();
UPDATE "Product" SET "barcode" = DEFAULT;
ALTER TABLE "Product" ALTER COLUMN "barcode" SET NOT NULL;
ALTER TABLE "Product" ADD CONSTRAINT "Product_barcode_range"
    CHECK ("barcode" BETWEEN 80000000 AND 89999999);
ALTER SEQUENCE product_barcode_seq OWNED BY "Product"."barcode";

CREATE FUNCTION reserve_product_barcode_skus() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF NEW."sku" = OLD."sku" THEN
            RETURN NEW;
        END IF;
    END IF;
    IF btrim(NEW."sku", E' \t\n\r\f' || chr(11)) ~ '^8[0-9]{7}$' THEN
        RAISE EXCEPTION 'This numeric SKU range is reserved for product barcodes'
            USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "Product_reserve_barcode_skus"
BEFORE INSERT OR UPDATE OF "sku" ON "Product"
FOR EACH ROW EXECUTE FUNCTION reserve_product_barcode_skus();

COMMIT;
