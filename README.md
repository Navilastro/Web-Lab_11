# Reading List (Web Lab 11)

This is a multi-user Reading List web application that I am building step by step from scratch for Lab 11. It uses Node.js, Express 5, and MongoDB with Mongoose on the server, and React with Vite on the client.

## Setup Notes

- Vite is used to set up the base React client scaffolding in the `client/` folder without using a Vite proxy. The client will connect directly to the Express API using the `VITE_API_URL` environment variable.
