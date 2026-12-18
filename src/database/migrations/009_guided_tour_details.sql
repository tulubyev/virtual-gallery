-- Дополнительные сведения афиши; старые экскурсии остаются доступными.
ALTER TABLE guided_tours ADD COLUMN museum_name VARCHAR(200) NOT NULL DEFAULT '';
ALTER TABLE guided_tours ADD COLUMN route_description TEXT NOT NULL DEFAULT '';
ALTER TABLE guided_tours ADD COLUMN artwork_highlights TEXT NOT NULL DEFAULT '';
