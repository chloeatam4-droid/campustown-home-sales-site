# College-town Home Sales Explorer

An interactive report on 35,442 completed home sales across 11 campus areas and 18 cities. It presents ten data-driven questions (Q1–Q10), an Explore dashboard for filtering and comparing sales, and an Insights section on data quality and the project workflow.

**[Visit the live report](https://chloeatam4-droid.github.io/campustown-home-sales-site/)**

## What the report covers

- **Q1–Q6:** Dataset-wide city and campus-area price patterns, market timing, and tax burden, each using its stated eligibility rule.
- **Q7–Q10:** Questions that recalculate when you change the selected bedroom count, price range, city/year, or campus-area criteria.
- **Explore:** Filter completed sales by campus, year, bedrooms, price, living area, city, and reported home features; compare places and inspect matching sales.
- **Insights:** A data-quality comparison showing how Q6's tax rule affects its result, plus a reflection on building the report with a coding agent.

## Data and scope

The site reads `data/college_town_home_sales.csv`. Price-based questions generally use sale prices from $10,000 to $5,000,000 inclusive; Q2, Q3's all-row ranking, and Q9 follow their separately stated scopes. Q6 additionally uses reported annual tax greater than $0 and less than 10% of sale price. Missing listing or contract dates are excluded from days-on-market calculations, and unknown home features remain distinct from No.

Values are as reported by the collection source and are not independently verified against county records. Sales are retained as individual rows keyed by `listing_id`; street addresses are not unique.

## Project

Built with GitHub Copilot (Copilot Auto), using plain HTML, CSS, and JavaScript. The source dataset was collected in March 2026.

**Citation:** College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation Center for Business Emerging Technologies.
