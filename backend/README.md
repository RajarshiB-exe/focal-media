
## Preview without Docker

When Docker is unavailable, run the backend with `SPRING_PROFILES_ACTIVE=local` to use an ephemeral H2 database, then run the frontend with `npm run dev`. Configure the bootstrap admin environment variables to create the local sign-in account. H2 data resets when the backend stops; use the default profile and Docker Compose for persistent MySQL development.
