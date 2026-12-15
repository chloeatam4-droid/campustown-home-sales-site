# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-11-20: Standardized city sale formatting and added quick context

- **Asked:** "standardize the number formatting and adding quick context (such as rounding dollar values, showing sale counts per city, or letting visitors search/filter by campus or city) while keeping data/ untouched."
- **Agent produced:** Updated `index.html` with whole-dollar median formatting, qualifying sale counts per city, campus names, and city/campus filters. Added a filtered-sales status and kept the data files unchanged.
- **Checked or changed:** Verify the table and filters in the browser against the CSV and `$10,000` rule. No dataset files were modified.

## 2026-12-15: Built the ten-question home sales dashboard

- **Asked:** "Read docs/data_description_sheet.md and inspect the dataset. Build the core site structure with a dedicated section for each graded question (Q1 through Q10). Strictly enforce these rules for all calculations:

Valid price scope: sale_price from $10,000 to $5,000,000 inclusive (apply to Q1, Q4, Q5, Q6, Q7, Q8, Q10). Use ALL rows for Q2, Q3's first ranking, and Q9 (with a valid sale_date).

Never deduplicate by street address; listing_id is the unique key.

Days on market = contract_date minus list_date in days (ignore rows where either date is blank; blank is not 0).

Q6 tax burden: use valid price rows where tax_annual_amount > 0 and < 10% of sale_price. Sum tax_annual_amount divided by sum of sale_price.

Q1–Q6 must remain static for the full dataset. Q7–Q10 must dynamically recalculate both the written answer and chart when the user changes inputs (allow free number inputs for Q8 price range and Q10 max budget, inclusive of endpoints).

Use at least 3 distinct chart types across Q1–Q10, with titles, formatted axes ($ and %), and tooltips."
- **Clarified:** "Q1. Which city has the highest median sale price? Show the median sale price of every city. Q2. Using all rows (no price rule), which city's mean sale price is furthest above its median, as a percent of the median? Show the mean and median of every city, and explain in one or two sentences what causes the largest gap. Compute the gap as (mean minus median) divided by the median. Q3. Rank the cities by mean sale price twice: once using all rows, and once using only sales with a sale_price from $10,000 to $5,000,000, inclusive. Which cities change rank, and by how many positions? Rank 1 is the highest mean. Q4. For each campus area, what was the percent change in median sale price from 2024 to 2025? Which campus area had the largest increase, and which campus areas had a decrease? Q5. For each campus area, what is the median days on market? Which campus area is the slowest (highest median), and which is the fastest (lowest median)? Q6. For each campus area, what is the total annual property tax as a percent of the total sale price? Add up tax_annual_amount and add up sale_price for the campus area, then divide the first sum by the second. Use rows with a valid price and a tax_annual_amount greater than 0 and less than 10% of the sale price. A few tax amounts are obvious errors (one is $1,000,000,000), and a single one would distort a sum. Which campus area has the highest tax burden, and which has the lowest? Q7. For a selected number of bedrooms (exactly that number), which city has the lowest median sale price? Show every city's median sale price and number of sales for that bedroom count. Q8. For a selected price range, which city has the shortest median days on market? Show every city's median days on market and the number of sales used. Q9. For a selected city and year, how many sales were recorded in each month, January to December? Use all rows with a sale date. Identify the month with the most sales. Q10. For a selected campus area, maximum budget, and minimum number of bedrooms, what is the median distance to campus (miles_to_campus), and how many sales meet the conditions? Each question is worth 5 points: 3 for the correct answer and 2 for a chart that shows it. For Q7 to Q10, both must be correct at the graders' settings."
- **Agent produced:** Replaced the single-city-median page with ten question sections, dataset-derived answers, SVG charts, and interactive controls for Q7–Q10. Updated the README with scope and calculation definitions.
- **Checked or changed:** Confirmed the source contains 35,442 rows and reviewed the data description sheet before implementing calculations. Verified parsing, calculation scopes, browser behavior, and interactive updates; the five source dataset files were left unchanged.
