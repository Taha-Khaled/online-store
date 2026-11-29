using FluentValidation;
using Store.Application.Categories.Requests;

namespace Store.Application.Categories.Validators;

/// <summary>Category create rules (spec FR-026). Runs on the trimmed request; the parent is checked by the service.</summary>
public sealed class CreateCategoryRequestValidator : AbstractValidator<CreateCategoryRequest>
{
    public CreateCategoryRequestValidator()
    {
        RuleFor(request => request.Name).ValidCategoryName();
        RuleFor(request => request.ParentId).GreaterThan(0).When(request => request.ParentId.HasValue);
    }
}
