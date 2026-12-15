# GymTrack

GymTrack is a mobile-first workout tracking web app prototype.

## Run locally

1. Download or clone this repository.
2. Open the project folder in Visual Studio Code.
3. Run `index.html` with the Live Server extension, or open it directly in a browser.

## Features in this demo

- Dashboard with workout totals, weekly sets, and recent activity
- Workout logging: exercise, weight, sets, reps, date, and optional body weight
- Workout history with edit and delete
- Weekly set totals and exercise load charts
- Personal records based on the heaviest logged load
- Exercise library with custom exercises
- Push, Pull, and Leg workout templates
- Black-and-red dark and light themes (dark is the default)
- Export and clear local demo data
- Responsive layout for phone and desktop

## Important demo limitation

This first version stores information in the current browser using `localStorage`. It is a frontend prototype, not a multi-user service. Data does not automatically sync between devices or accounts, and browser storage can be cleared by the user.

Do not use this demo as a secure account system or store sensitive information in it. The next development stage is to integrate Supabase authentication and database policies (Row Level Security) so each member can only access their own records.

## Stack

- HTML
- CSS
- Vanilla JavaScript
- Chart.js (CDN)
- Browser localStorage

## Project status

Frontend demo v0.1.
