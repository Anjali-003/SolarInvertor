# UAT check before MNRE runs its own tests (spec section 10)

Needs the UAT server, so it cannot run on a local computer.

To test:

- HTTPS with a valid CA certificate, TLS 1.2 or newer, plain HTTP refused (2.2)
- only the allowed IP addresses get in (3.4)
- the self-check list of section 10.2 on all three APIs
- the test data is there: 5 inverters with 60 days of generation, 2 gateways (10.1)
- the answer times of all three APIs over the internet (sections 5 to 7)
- security scan of the three APIs, as preparation for the CERT-In audit (3.4)
