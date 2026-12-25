package app.lightmove.api.candidate.model;

import org.springframework.modulith.NamedInterface;

/** Someone who works at a company, as a colleague types them in; only the name and the company are certain. */
@NamedInterface(name = "api", propagate = false)
public record NewCompanyContact(String fullName, String title, String companyName, String email, String phone) {}
