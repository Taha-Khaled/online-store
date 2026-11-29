using FluentValidation;
using Store.Application.Products.Requests;
using Store.Domain;

namespace Store.Application.Products.Validators;

/// <summary>Image update rules (spec FR-023): something to change, and a display order within range.</summary>
public sealed class UpdateImageRequestValidator : AbstractValidator<UpdateImageRequest>
{
    public UpdateImageRequestValidator()
    {
        RuleFor(request => request)
            .Must(request => request.IsMain.HasValue || request.DisplayOrder.HasValue)
            .OverridePropertyName("body")
            .WithMessage("Send isMain, displayOrder or both.");
        RuleFor(request => request.DisplayOrder)
            .InclusiveBetween(1, StoreLimits.MaxImageDisplayOrder)
            .When(request => request.DisplayOrder.HasValue);
    }
}
