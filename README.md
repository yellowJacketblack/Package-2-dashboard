# Package-2-dashboard



I built a complete analytics platform called ["GIRL, the Butler."](https://yellowjacketblack.github.io/Package-2-dashboard/) It’s designed to help businesses track their brand online and make smarter inventory and sales decisions. The system collects web mentions, search trends, and sales data through manual uploads from the user, then turns it into clear reports and daily action plans.

## How it works

The platform has two main parts that work together seamlessly. Part 1: The User Dashboard This is the interface that sellers, administrators, and viewers use. I built it as a website that runs directly in a web browser. It lets users:

- Log in securely (using LINE or email).
- Enter new inventory purchases and sales.
- Upload search trend data from Google Trends.
- View interactive reports and charts on brand popularity, keyword trends, and financial return on investment (ROI)
- The dashboard doesn’t do the heavy math itself. It’s designed for input and display, connecting to a secure database to store all the information users provide.
- Instead the dashboard ingests data from supabase using javascript and renders the charts as SVG's embedded in HTML pages.
- The supabase handshake is handled by an anonymous public key, this key does not let you write to the database itself, just handles rendering charts.

## The Analysis Engine. 

This is the brain of the operation. I built a set of automated scripts that run on a schedule, day and night. Their job is to:

- Read all the new data entered into the dashboard.
- Perform complex analysis like identifying rising vs. fading keywords, calculating growth rates, and scoring keywords for social media potential.
- Figure out which marketing strategies led to actual sales and calculate weekly profit and loss.
- Store these cooked-up insights back into the database, ready for the dashboard to display. These two parts are connected by a cloud database, which acts as the single source of truth. The dashboard feeds it raw data, and the analysis engine feeds it insights.

## The End-to-End Workflow: 

From Signal to Strategy. The system’s power is in this complete loop:

1. Collect: Users feed in sales, new inventory, and search trends to see what’s happening.
2. Process: My automated scripts run daily and weekly, crunching that data to find patterns.
3. Interpret: The system answers key questions: Are we gaining or losing buzz? Which keywords are most profitable? Did last week's strategies actually work?
4. Recommend: It generates clear reports and even sends daily mobile alerts with three specific, data-backed search strategies for the team to act on.
5. Close the Loop: The next round of sales data shows if those recommendations worked, creating a cycle of continuous learning and improvement. In my own words, I built this system to transform the overwhelming noise of online chatter and sales logs into a clear, actionable workflow. It moves from raw data to evidence, and from evidence to explanation and a concrete recommendation. The ultimate goal is to give businesses a clear, data driven advantage in understanding their market and making decisions that drive growth.

## Results 
