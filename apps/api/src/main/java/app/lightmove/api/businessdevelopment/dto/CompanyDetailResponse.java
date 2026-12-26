package app.lightmove.api.businessdevelopment.dto;

import java.util.List;

public record CompanyDetailResponse(CompanyRowResponse company, OffLimitsTermResponse offLimitsTerm,
                                    List<CompanyColleagueResponse> colleagues,
                                    List<PlacementResponse> placements) {}
