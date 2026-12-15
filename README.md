# College-town home sales: ten questions

An interactive, data-driven look at home sales across 11 campus areas and 18 cities. The site answers ten questions about city prices, campus-area market timing and taxes, monthly closings, and distance to campus, followed by an interactive data explorer.

## Live site

https://chloeatam4-droid.github.io/campustown-home-sales-site/

## Data notes

The site reads `data/college_town_home_sales.csv` directly. All rows are retained as individual sales; `listing_id` is the row key, and street addresses are never used to deduplicate.

- **Valid price scope:** `sale_price` from $10,000 to $5,000,000 inclusive. This applies to Q1, Q4, Q5, Q6, Q7, Q8 and Q10.
- **All-row scope:** Q2 and Q3's first ranking use every row regardless of price. Q9 counts every row with a valid `sale_date`.
- **Days on market:** `contract_date` minus `list_date` in days. Rows missing either date are excluded; a missing date is never treated as zero.
- **Tax burden (Q6):** among valid-price rows, include only `tax_annual_amount > 0` and `tax_annual_amount < 10%` of sale price. Divide the sum of included annual taxes by the sum of included sale prices for each campus area.
- **Interactive inputs:** Q7 selects an exact bedroom count. Q8 uses inclusive, user-entered price endpoints, intersected with the valid-price scope. Q9 selects a city and sale year. Q10 selects a campus area, inclusive maximum budget, and minimum bedrooms; valid-price scope also applies.
- **Explore the Data:** filters campus area, sale year, bedrooms, city, valid-price range, living area and three-state property features, preserving unknown values separately from No. The map uses city median coordinates, comparison supports campus areas and cities, and results can be sorted. Active filters are synchronized to URL query parameters.
- The Q1–Q6 answers and charts are calculated once for the complete dataset and are not affected by Explore filters. Q7–Q10 recalculate both the answer and chart when an input changes.

The CSV parser keeps missing values distinct from numeric zero. Sale dates are interpreted in UTC to avoid browser timezone shifts. The site's charts are rendered as SVG and include axis labels, formatted values, and data-point tooltips.

## Files

| Path | Purpose |
|---|---|
| `index.html` | Dashboard structure, ten question sections, and Explore controls |
| `styles.css` | Responsive layout, chart styling, and Explore dashboard styling |
| `app.js` | CSV loading, calculations, interactive controls, map, and SVG charts |
| `data/college_town_home_sales.csv` | Source dataset (do not edit) |
| `docs/data_description_sheet.md` | Dataset definitions and known data limitations |

## Tools

Plain HTML, CSS and JavaScript with Leaflet loaded from a CDN; no build step or package-manager dependencies. The site is published from the repository root by `.github/workflows/pages.yml`.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies. Data collected March 2026.
