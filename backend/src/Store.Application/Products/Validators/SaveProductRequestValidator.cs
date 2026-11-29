using FluentValidation;
using Store.Application.Common.Slugs;
using Store.Application.Products.Requests;

namespace Store.Application.Products.Validators;

/// <summary>
/// Product create/update rules (spec FR-007, FR-009; research R5). Runs on the trimmed request.
/// Category existence and the reserved slug are checked by the service.
/// </summary>
public sealed class SaveProductRequestValidator : AbstractValidator<SaveProductRequest>
{
    public const int MinNameLength = 2;
    public const int MaxNameLength = 200;
    public const int MaxDescriptionLength = 2000;
    public const decimal MaxPrice = 1_000_000m;

    public SaveProductRequestValidator()
    {
        RuleFor(request => request.Name)
            .NotEmpty()
            .Length(MinNameLength, MaxNameLength);

        RuleFor(request => request.Slug)
            .Must(SlugRules.IsValid)
            .WithMessage(SlugRules.InvalidMessage)
            .When(request => request.Slug is not null);

        RuleFor(request => request.Description)
            .MaximumLength(MaxDescriptionLength);

        RuleFor(request => request.Price)
            .GreaterThan(0)
            .LessThanOrEqualTo(MaxPrice)
            .PrecisionScale(9, 2, ignoreTrailingZeros: true);

        RuleFor(request => request.CategoryId)
            .GreaterThan(0);
    }
}
