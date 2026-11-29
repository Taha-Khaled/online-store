using FluentValidation;
using Store.Application.Categories.Requests;

namespace Store.Application.Categories.Validators;

/// <summary>Category rename rules (spec FR-027). Runs on the trimmed request.</summary>
public sealed class RenameCategoryRequestValidator : AbstractValidator<RenameCategoryRequest>
{
    public RenameCategoryRequestValidator()
    {
        RuleFor(request => request.Name).ValidCategoryName();
    }
}
